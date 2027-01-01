import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { findEmailedLink } from "@/server/features/accounts/emailed-link-reads.ts";
import type { SignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import {
  type SignUpDetails,
  signUpName,
  signUpParts,
} from "@/server/features/accounts/sign-in-writes.ts";
import { postponeBeyondLimit } from "@/server/features/goals/goal-limit.ts";
import { invitationWithLink } from "@/server/features/goals/invitation-link.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { lockAccountForWrite } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { goalInvitationTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { goalInvitations, goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

type InvitationAnswer = "accept" | "decline";

type AcceptLinkResult =
  | {
      readonly kind: "accepted";
      readonly userId: UserId;
      readonly goalId: GoalId;
    }
  | { readonly kind: "needs-name" }
  | { readonly kind: "sign-in-link"; readonly link: SignInLink }
  | { readonly kind: "missing" };

async function lockInvitingGoal(tx: Transaction, invitation: SQL | undefined): Promise<void> {
  await tx
    .select({ id: goals.id })
    .from(goals)
    .where(
      inArray(
        goals.id,
        tx.select({ id: goalInvitations.goalId }).from(goalInvitations).where(invitation),
      ),
    )
    .for("no key update");
}

const JOINED: SQL = sql`
  insert into ${goalMembers} (goal_id, user_id)
  select ${goals.id}, accepted.invitee_id
  from accepted join ${goals} on ${goals.id} = accepted.goal_id
  where ${goals.userId} <> accepted.invitee_id
  on conflict do nothing
`;

function answerInvitation(
  user: UserId,
  goalId: GoalId,
  answer: InvitationAnswer,
): Promise<WriteResult> {
  const invitation = and(eq(goalInvitations.goalId, goalId), goalInvitationTo(user));
  const changed = { accounts: [user], goals: [goalId] };
  return saveChange(
    { name: "answerInvitation", user, changed },
    async (tx): Promise<WriteResult> => {
      const fighters = await lockAccountForWrite(tx, user, "no key update");
      if (fighters === undefined) {
        return { kind: "missing" };
      }
      if (answer === "decline") {
        const declined = await tx
          .delete(goalInvitations)
          .where(invitation)
          .returning({ id: goalInvitations.goalId });
        return { kind: declined.length === 0 ? "missing" : "saved" };
      }
      await lockInvitingGoal(tx, invitation);
      await saveEndedFights(tx, fighters);
      const { rows } = await tx.execute<Record<string, unknown>>(sql`
        with accepted as (
          delete from ${goalInvitations} where ${invitation}
          returning goal_id, invitee_id
        ),
        joined as (${JOINED})
        select from accepted
      `);
      if (rows.length === 0) {
        return { kind: "missing" };
      }
      await postponeBeyondLimit(tx, goalId, sql`people.user_id = ${user}`);
      return { kind: "saved" };
    },
  );
}

const ACCEPTED_FIELDS = {
  goalId: sql`link.goal_id`.mapWith(goals.id),
  ready: sql<boolean>`account.id is not null`,
} as const;

async function acceptIn(
  tx: Transaction,
  invitation: SQL | undefined,
  details: SignUpDetails,
): Promise<Row<typeof ACCEPTED_FIELDS> | undefined> {
  const [accepted] = await tx
    .with(
      tx.$with("link", {}).as(sql`
        select id, goal_id, invitee_id from ${goalInvitations}
        where ${invitation}
        for update
      `),
      tx.$with("account", {}).as(sql`
        select ${users.id} from link
        join ${users} on ${users.id} = link.invitee_id
        where ${users.accountState} <> 'invited'
          or ${signUpName(details)}::text is not null
      `),
      tx.$with("accepted", {}).as(sql`
        delete from ${goalInvitations} using link, account
        where ${goalInvitations.id} = link.id
        returning ${goalInvitations.goalId}, ${goalInvitations.inviteeId}
      `),
      tx.$with("joined", {}).as(JOINED),
      ...signUpParts(tx, "account", details),
    )
    .select(ACCEPTED_FIELDS)
    .from(sql`link left join account on true`);
  return accepted;
}

async function acceptInvitationLink(
  token: string,
  now: Date,
  details: SignUpDetails,
): Promise<AcceptLinkResult> {
  if (!TOKEN_FORMAT.test(token)) {
    return { kind: "missing" };
  }
  const link = invitationWithLink(token, now);
  const { inviteeId, signInLink, accepted } = await writeTransaction(
    "acceptInvitationLink",
    async (tx) => {
      const found = await findEmailedLink(tx, token, now);
      if (found.inviteeId === undefined) {
        return { ...found, accepted: undefined };
      }
      const invitation = and(link, goalInvitationTo(found.inviteeId));
      await lockInvitingGoal(tx, invitation);
      await saveEndedFights(tx, found.fighters);
      const joined = await acceptIn(tx, invitation, details);
      if (joined?.ready === true) {
        await postponeBeyondLimit(tx, joined.goalId, sql`people.user_id = ${found.inviteeId}`);
      }
      return { ...found, accepted: joined };
    },
  );
  if (signInLink !== undefined) {
    return { kind: "sign-in-link", link: signInLink };
  }
  if (inviteeId === undefined || accepted === undefined) {
    return { kind: "missing" };
  }
  if (!accepted.ready) {
    return { kind: "needs-name" };
  }
  const { goalId } = accepted;
  expireReads({ accounts: [inviteeId], goals: [goalId] });
  return { kind: "accepted", userId: inviteeId, goalId };
}

export { acceptInvitationLink, answerInvitation };
