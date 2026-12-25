import { and, asc, eq, gt, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type {
  GrimoirePeople,
  GrimoirePerson,
} from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { inviters } from "@/server/features/grimoires/pending-invitation-reads.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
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

const people = alias(users, "people");

const LINK_FIELDS = {
  grimoireId: grimoires.id,
  grimoireName: grimoires.name,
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

function person({ id, name, email }: PeopleRow["owner"]): GrimoirePerson {
  return { id, displayName: displayName(name, email) };
}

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
    members: members.map(person),
    invited,
  };
}

async function readInvitationLink(
  token: string,
  now: Date,
): Promise<InvitationLink | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const tokenHash = hexSha256(token);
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
      .innerJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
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
  return {
    ...link,
    invitedBy: displayName(inviterName, inviterEmail),
    needsName: accountState === "invited",
  };
}

export { peopleColumn, readInvitationLink, toGrimoirePeople };
