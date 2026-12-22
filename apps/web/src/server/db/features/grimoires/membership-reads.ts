// Quest membership as its pages and link pages read it: who a quest is open
// to, the invitations waiting for a user, and what an acceptance link
// invites to. The writes that change them are in
// src/server/db/features/grimoires/: invitation-writes.ts,
// invitation-answers.ts and membership-writes.ts.

import { and, asc, desc, eq, gt } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type {
  GrimoirePeople,
  GrimoirePerson,
  PendingGrimoire,
} from "@/domain/grimoires/membership.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { hashToken, TOKEN_FORMAT } from "@/server/auth/emailed-link.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepGrimoireRead } from "@/server/db/shared/grimoire-read-cache.ts";
import {
  grimoireInvitationOpenTo,
  grimoireInvitationTo,
  grimoireMemberOpenTo,
  grimoireOpenTo,
  grimoirePendingFor,
} from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/db/tables/grimoire-members.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { displayName } from "@/shared/rules/accounts/display-name.ts";
import { parseGrimoireId, parseUserId } from "@/shared/text/ids.ts";

// The inviter, joined beside the invitee when a query reads both.
const inviters = alias(users, "inviters");

function person(row: {
  readonly id: string;
  readonly name: string | null;
  readonly email: string;
}): GrimoirePerson | undefined {
  const id = parseUserId(row.id);
  if (id === undefined) {
    return undefined;
  }
  return { id, displayName: displayName(row.name, row.email) };
}

// What an acceptance link reads as before anyone continues: the quest it
// invites to, who invited, and the invitee's account, whose state says
// whether continuing needs a name.
interface InvitationLink {
  readonly questId: GrimoireId;
  readonly grimoireName: string;
  readonly invitedBy: string | undefined;
  readonly inviteeEmail: string;
  readonly inviteeId: UserId;
  readonly needsName: boolean;
}

// The quest's owner, members and pending invitees, as user sees them;
// undefined unless the quest is open to user.
async function listGrimoirePeople(
  user: UserId,
  questId: GrimoireId,
): Promise<GrimoirePeople | undefined> {
  "use cache";
  keepGrimoireRead(user, questId);
  return await withAppErrors(
    "list quest people",
    async (): Promise<GrimoirePeople | undefined> => {
      const db = getDb();
      const [[owner], members, invited] = await Promise.all([
        db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(quests)
          .innerJoin(users, eq(users.id, quests.userId))
          .where(and(eq(quests.id, questId), grimoireOpenTo(user))),
        db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            joinedAt: grimoireMembers.joinedAt,
          })
          .from(grimoireMembers)
          .innerJoin(users, eq(users.id, grimoireMembers.userId))
          .where(
            and(
              eq(grimoireMembers.questId, questId),
              grimoireMemberOpenTo(user),
            ),
          )
          .orderBy(asc(grimoireMembers.joinedAt), asc(users.email)),
        db
          .select({
            id: users.id,
            email: users.email,
            invitedAt: grimoireInvitations.createdAt,
          })
          .from(grimoireInvitations)
          .innerJoin(users, eq(users.id, grimoireInvitations.inviteeId))
          .where(
            and(
              eq(grimoireInvitations.questId, questId),
              grimoireInvitationOpenTo(user),
            ),
          )
          .orderBy(asc(grimoireInvitations.createdAt), asc(users.email)),
      ]);
      if (owner === undefined) {
        return undefined;
      }
      const ownerPerson = person(owner);
      if (ownerPerson === undefined) {
        return undefined;
      }
      return {
        owner: ownerPerson,
        members: members.flatMap((row) => {
          const found = person(row);
          if (found === undefined) {
            return [];
          }
          return [{ ...found, joinedAt: row.joinedAt }];
        }),
        invited: invited.flatMap((row) => {
          const id = parseUserId(row.id);
          if (id === undefined) {
            return [];
          }
          return [{ id, displayName: row.email, invitedAt: row.invitedAt }];
        }),
      };
    },
  );
}

// The quests the user is invited to and hasn't accepted, newest invitation
// first.
async function listPendingGrimoires(user: UserId): Promise<PendingGrimoire[]> {
  "use cache";
  return await withAppErrors("list pending quests", async () => {
    const rows = await getDb()
      .select({
        questId: quests.id,
        name: quests.name,
        status: quests.status,
        invitedAt: grimoireInvitations.createdAt,
        inviterName: inviters.name,
        inviterEmail: inviters.email,
      })
      .from(grimoireInvitations)
      .innerJoin(quests, eq(quests.id, grimoireInvitations.questId))
      .leftJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
      .where(and(grimoireInvitationTo(user), grimoirePendingFor(user)))
      .orderBy(desc(grimoireInvitations.createdAt), asc(quests.id));
    keepRead(
      user,
      rows.flatMap(({ questId }) => parseGrimoireId(questId) ?? []),
    );
    return rows.flatMap((row) => {
      const questId = parseGrimoireId(row.questId);
      if (questId === undefined) {
        return [];
      }
      let invitedBy: string | undefined;
      if (row.inviterEmail !== null) {
        invitedBy = displayName(row.inviterName, row.inviterEmail);
      }
      return [
        {
          questId,
          name: row.name,
          status: row.status,
          invitedBy,
          invitedAt: row.invitedAt,
        },
      ];
    });
  });
}

// The acceptance link holding the token, or undefined if it isn't one the
// site made, or has expired, been used, replaced or withdrawn. Opening a
// link reads it only.
async function readInvitationLink(
  token: string,
  now: Date,
): Promise<InvitationLink | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const tokenHash = await hashToken(token);
  const [row] = await withAppErrors("read invitation link", () =>
    getDb()
      .select({
        questId: quests.id,
        grimoireName: quests.name,
        inviteeId: users.id,
        inviteeEmail: users.email,
        accountState: users.accountState,
        inviterName: inviters.name,
        inviterEmail: inviters.email,
      })
      .from(grimoireInvitations)
      .innerJoin(quests, eq(quests.id, grimoireInvitations.questId))
      .innerJoin(users, eq(users.id, grimoireInvitations.inviteeId))
      .leftJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
      .where(
        and(
          eq(grimoireInvitations.tokenHash, tokenHash),
          gt(grimoireInvitations.linkExpiresAt, now),
        ),
      ),
  );
  const questId = parseGrimoireId(row?.questId ?? "");
  const inviteeId = parseUserId(row?.inviteeId ?? "");
  if (row === undefined || questId === undefined || inviteeId === undefined) {
    return undefined;
  }
  let invitedBy: string | undefined;
  if (row.inviterEmail !== null) {
    invitedBy = displayName(row.inviterName, row.inviterEmail);
  }
  return {
    questId,
    grimoireName: row.grimoireName,
    invitedBy,
    inviteeEmail: row.inviteeEmail,
    inviteeId,
    needsName: row.accountState === "invited",
  };
}

export { listGrimoirePeople, listPendingGrimoires, readInvitationLink };
