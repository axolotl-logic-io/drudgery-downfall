// Grimoire membership as its pages and link pages read it: who a grimoire is
// open to, and what an acceptance link invites to. A user's own invitations are
// in pending-invitation-reads.ts. The writes that change them are in
// src/server/features/grimoires/: invitation-writes.ts,
// invitation-answer-writes.ts and membership-writes.ts.

import { and, asc, eq, gt, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type {
  GrimoirePeople,
  GrimoirePerson,
} from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { hexSha256 } from "@/server/shared/crypto/hexadecimal.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireInvitationOpenTo,
  grimoireMemberOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import {
  type Row,
  readObject,
  readRows,
} from "@/server/shared/db/read-rows.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// The inviter, joined beside the invitee when a query reads both.
const inviters = alias(users, "inviters");

const people = alias(users, "people");

// The grimoire an acceptance link invites to, and the invitee's account.
const LINK_FIELDS = {
  grimoireId: grimoires.id,
  grimoireName: grimoires.name,
  inviteeId: users.id,
  inviteeEmail: users.email,
} as const;

// What an acceptance link reads as before anyone continues.
type InvitationLink = Row<typeof LINK_FIELDS> & {
  readonly invitedBy: string | undefined;
  // Whether the invitee's account needs a name to continue.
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
  joinedAt: grimoireMembers.joinedAt,
} as const;

// An invitee is shown by address only, even when their account has a name.
const INVITED_FIELDS = {
  id: people.id,
  displayName: people.email,
  invitedAt: grimoireInvitations.createdAt,
} as const;

interface PeopleRow {
  readonly owner: Row<typeof OWNER_FIELDS>;
  readonly members: readonly Row<typeof MEMBER_FIELDS>[];
  readonly invited: readonly Row<typeof INVITED_FIELDS>[];
}

function person({ id, name, email }: PeopleRow["owner"]): GrimoirePerson {
  return { id, displayName: displayName(name, email) };
}

// The owner, members and pending invitees of a query's `grimoires` row as one JSON
// column. The query must check that the grimoire is open to user, and join its
// owner as `users`. toGrimoirePeople gives their display names.
function peopleColumn(user: UserId): SQL<PeopleRow> {
  return readObject({
    owner: readObject(OWNER_FIELDS),
    members: readRows(MEMBER_FIELDS, (select) =>
      select
        .from(grimoireMembers)
        .innerJoin(people, eq(people.id, grimoireMembers.userId))
        .where(
          and(
            eq(grimoireMembers.grimoireId, grimoires.id),
            grimoireMemberOpenTo(user),
          ),
        )
        .orderBy(asc(grimoireMembers.joinedAt), asc(people.email)),
    ),
    invited: readRows(INVITED_FIELDS, (select) =>
      select
        .from(grimoireInvitations)
        .innerJoin(people, eq(people.id, grimoireInvitations.inviteeId))
        .where(
          and(
            eq(grimoireInvitations.grimoireId, grimoires.id),
            grimoireInvitationOpenTo(user),
          ),
        )
        .orderBy(asc(grimoireInvitations.createdAt), asc(people.email)),
    ),
  });
}

function toGrimoirePeople({
  owner,
  members,
  invited,
}: PeopleRow): GrimoirePeople {
  return {
    owner: person(owner),
    members: members.map((row) => ({ ...person(row), joinedAt: row.joinedAt })),
    invited,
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
  const tokenHash = await hexSha256(token);
  const [row] = await withAppErrors("readInvitationLink", () =>
    getDb()
      .select({
        ...LINK_FIELDS,
        accountState: users.accountState,
        inviterName: inviters.name,
        inviterEmail: inviters.email,
      })
      .from(grimoireInvitations)
      .innerJoin(grimoires, eq(grimoires.id, grimoireInvitations.grimoireId))
      .innerJoin(users, eq(users.id, grimoireInvitations.inviteeId))
      .leftJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
      .where(
        and(
          eq(grimoireInvitations.tokenHash, tokenHash),
          gt(grimoireInvitations.linkExpiresAt, now),
        ),
      ),
  );
  if (row === undefined) {
    return undefined;
  }
  const { accountState, inviterName, inviterEmail, ...link } = row;
  const invitedBy: string | undefined =
    inviterEmail === null ? undefined : displayName(inviterName, inviterEmail);
  return { ...link, invitedBy, needsName: accountState === "invited" };
}

export { peopleColumn, readInvitationLink, toGrimoirePeople };
