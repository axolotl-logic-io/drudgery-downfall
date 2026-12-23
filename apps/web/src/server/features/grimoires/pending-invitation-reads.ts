// The grimoires a user is invited to, as a part of a page's statement.
import { and, asc, desc, eq, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import {
  grimoireInvitationTo,
  grimoirePendingFor,
} from "@/server/shared/db/owner-scope.ts";
import {
  orNull,
  type Row,
  readRows,
  readWhen,
} from "@/server/shared/db/read-rows.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const inviters = alias(users, "inviters");

// The fields of an invitation that pages show, beside who sent it.
const PENDING_FIELDS = {
  grimoireId: grimoires.id,
  name: grimoires.name,
  invitedAt: grimoireInvitations.createdAt,
} as const;

const PENDING_ROW_FIELDS = {
  ...PENDING_FIELDS,
  inviterName: inviters.name,
  // Null when the inviter's account is gone.
  inviterEmail: orNull(inviters.email),
} as const;
type PendingRows = readonly Row<typeof PENDING_ROW_FIELDS>[];

// The user's invitations as a JSON column of any select. Only the select's
// first row holds them, so many rows don't repeat them. The select needs at
// least one row, even for a user with no open grimoire.
function pendingColumn(user: UserId): SQL<PendingRows | null> {
  const pending = readRows(PENDING_ROW_FIELDS, (select) =>
    select
      .from(grimoireInvitations)
      .innerJoin(grimoires, eq(grimoires.id, grimoireInvitations.grimoireId))
      .leftJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
      .where(and(grimoireInvitationTo(user), grimoirePendingFor(user)))
      .orderBy(desc(grimoireInvitations.createdAt), asc(grimoires.id)),
  );
  return readWhen(sql`row_number() over () = 1`, pending);
}

// The grimoires that pendingColumn read, the newest invitation first.
function toPendingGrimoires(
  rows: readonly { readonly pending: PendingRows | null }[],
): PendingGrimoire[] {
  const invitations =
    rows.find(({ pending }) => pending !== null)?.pending ?? [];
  return invitations.map(({ inviterName, inviterEmail, ...invitation }) => {
    const invitedBy: string | undefined =
      inviterEmail === null
        ? undefined
        : displayName(inviterName, inviterEmail);
    return { ...invitation, invitedBy };
  });
}

export type { PendingRows };
export { PENDING_FIELDS, pendingColumn, toPendingGrimoires };
