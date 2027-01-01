import { and, asc, eq, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { GoalPeople, GoalPerson } from "@/domain/features/goals/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { invitationWithLink } from "@/server/features/goals/invitation-link.ts";
import { inviters } from "@/server/features/goals/pending-invitation-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalInvitationOpenTo, goalMemberOpenTo } from "@/server/shared/db/owner-scope.ts";
import { type Row, readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { goalInvitations, goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const people = alias(users, "people");

const LINK_FIELDS = {
  goalId: goals.id,
  goalName: goals.name,
  inviteeId: users.id,
  inviteeEmail: users.email,
} as const;

type InvitationLink = Row<typeof LINK_FIELDS> & {
  readonly invitedBy: string;
  readonly needsName: boolean;
};

const OWNER_FIELDS = {
  id: users.id,
  name: users.name,
  email: users.email,
} as const;

const MEMBER_FIELDS = {
  id: people.id,
  name: people.name,
  email: people.email,
} as const;

const INVITED_FIELDS = {
  id: people.id,
  displayName: people.email,
} as const;

interface PeopleRow {
  readonly owner: Row<typeof OWNER_FIELDS>;
  readonly members: readonly Row<typeof MEMBER_FIELDS>[];
  readonly invited: readonly Row<typeof INVITED_FIELDS>[];
}

function person({ id, name, email }: PeopleRow["owner"]): GoalPerson {
  return { id, displayName: displayName(name, email) };
}

function peopleColumn(user: UserId): SQL<PeopleRow> {
  return readObject({
    owner: readObject(OWNER_FIELDS),
    members: readRows(MEMBER_FIELDS, (select) =>
      select
        .from(goalMembers)
        .innerJoin(people, eq(people.id, goalMembers.userId))
        .where(and(eq(goalMembers.goalId, goals.id), goalMemberOpenTo(user)))
        .orderBy(asc(goalMembers.joinedAt), asc(people.email)),
    ),
    invited: readRows(INVITED_FIELDS, (select) =>
      select
        .from(goalInvitations)
        .innerJoin(people, eq(people.id, goalInvitations.inviteeId))
        .where(and(eq(goalInvitations.goalId, goals.id), goalInvitationOpenTo(user)))
        .orderBy(asc(goalInvitations.createdAt), asc(people.email)),
    ),
  });
}

function toGoalPeople({ owner, members, invited }: PeopleRow): GoalPeople {
  return {
    owner: person(owner),
    members: members.map(person),
    invited,
  };
}

async function readInvitationLink(token: string, now: Date): Promise<InvitationLink | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const [row] = await withAppErrors("readInvitationLink", () =>
    getDb()
      .select({
        ...LINK_FIELDS,
        accountState: users.accountState,
        inviterName: inviters.name,
        inviterEmail: inviters.email,
      })
      .from(goalInvitations)
      .innerJoin(goals, eq(goals.id, goalInvitations.goalId))
      .innerJoin(users, eq(users.id, goalInvitations.inviteeId))
      .innerJoin(inviters, eq(inviters.id, goalInvitations.inviterId))
      .where(invitationWithLink(token, now)),
  );
  if (row === undefined) {
    return undefined;
  }
  const { accountState, inviterName, inviterEmail, ...link } = row;
  return {
    ...link,
    invitedBy: displayName(inviterName, inviterEmail),
    needsName: accountState === "invited",
  };
}

export { peopleColumn, readInvitationLink, toGoalPeople };
