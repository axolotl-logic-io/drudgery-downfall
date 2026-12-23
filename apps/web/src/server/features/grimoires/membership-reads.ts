// Quest membership as its pages and link pages read it: who a quest is open
// to, and what an acceptance link invites to. A user's own invitations are in
// pending-invitation-reads.ts. The writes that change them are in
// src/server/features/grimoires/: invitation-writes.ts,
// invitation-answers.ts and membership-writes.ts.

import { and, asc, eq, gt, type SQL } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import type {
  GrimoirePeople,
  GrimoirePerson,
} from "@/domain/features/grimoires/membership.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  USER_ID,
  type UserId,
} from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import {
  hashToken,
  TOKEN_FORMAT,
} from "@/server/features/accounts/emailed-link.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { jsonObject, namedColumns } from "@/server/shared/db/json-columns.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  grimoireInvitationOpenTo,
  grimoireMemberOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// The inviter, joined beside the invitee when a query reads both.
const inviters = alias(users, "inviters");

function person(row: {
  readonly id: string;
  readonly name: string | null;
  readonly email: string;
}): GrimoirePerson | undefined {
  const id = USER_ID.safeParse(row.id).data;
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

const PEOPLE = z.object({
  owner: z.object({
    id: z.string(),
    name: z.string().nullable(),
    email: z.string(),
  }),
  members: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      email: z.string(),
      joinedAt: JSON_INSTANT,
    }),
  ),
  invited: z.array(
    z.object({ id: z.string(), email: z.string(), invitedAt: JSON_INSTANT }),
  ),
});

// The owner, members and pending invitees of a query's `quests` row as one
// JSON column. The query must check that the quest is open to user, and join
// its owner as `users`. toGrimoirePeople parses the column.
function peopleColumn(user: UserId): SQL<unknown> {
  const people = alias(users, "people");
  const members = new QueryBuilder()
    .select(
      namedColumns({
        id: people.id,
        name: people.name,
        email: people.email,
        joinedAt: grimoireMembers.joinedAt,
      }),
    )
    .from(grimoireMembers)
    .innerJoin(people, eq(people.id, grimoireMembers.userId))
    .where(
      and(eq(grimoireMembers.questId, quests.id), grimoireMemberOpenTo(user)),
    )
    .orderBy(asc(grimoireMembers.joinedAt), asc(people.email));
  const invited = new QueryBuilder()
    .select(
      namedColumns({
        id: people.id,
        email: people.email,
        invitedAt: grimoireInvitations.createdAt,
      }),
    )
    .from(grimoireInvitations)
    .innerJoin(people, eq(people.id, grimoireInvitations.inviteeId))
    .where(
      and(
        eq(grimoireInvitations.questId, quests.id),
        grimoireInvitationOpenTo(user),
      ),
    )
    .orderBy(asc(grimoireInvitations.createdAt), asc(people.email));
  return jsonObject({
    owner: jsonObject({ id: users.id, name: users.name, email: users.email }),
    members: jsonRows(members),
    invited: jsonRows(invited),
  });
}

function toGrimoirePeople(column: unknown): GrimoirePeople | undefined {
  const { owner, members, invited } = PEOPLE.parse(column);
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
      const id = USER_ID.safeParse(row.id).data;
      if (id === undefined) {
        return [];
      }
      return [{ id, displayName: row.email, invitedAt: row.invitedAt }];
    }),
  };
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
  const questId = GRIMOIRE_ID.safeParse(row?.questId).data;
  const inviteeId = USER_ID.safeParse(row?.inviteeId).data;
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

export { peopleColumn, readInvitationLink, toGrimoirePeople };
