import { asc, desc, eq, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { grimoireInvitationTo } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows, readWhen } from "@/server/shared/db/read-rows.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const inviters = alias(users, "inviters");

const PENDING_FIELDS = {
  grimoireId: grimoires.id,
  name: grimoires.name,
} as const;

const PENDING_ROW_FIELDS = {
  ...PENDING_FIELDS,
  inviterName: inviters.name,
  inviterEmail: inviters.email,
} as const;
type PendingRows = readonly Row<typeof PENDING_ROW_FIELDS>[];

function pendingColumn(user: UserId): SQL<PendingRows | null> {
  const pending = readRows(PENDING_ROW_FIELDS, (select) =>
    select
      .from(grimoireInvitations)
      .innerJoin(grimoires, eq(grimoires.id, grimoireInvitations.grimoireId))
      .innerJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
      .where(grimoireInvitationTo(user))
      .orderBy(desc(grimoireInvitations.createdAt), asc(grimoires.id)),
  );
  return readWhen(sql`row_number() over () = 1`, pending);
}

function toPendingGrimoires(
  rows: readonly { readonly pending: PendingRows | null }[],
): PendingGrimoire[] {
  const invitations =
    rows.find(({ pending }) => pending !== null)?.pending ?? [];
  return invitations.map(({ inviterName, inviterEmail, ...invitation }) => ({
    ...invitation,
    invitedBy: displayName(inviterName, inviterEmail),
  }));
}

export type { PendingRows };
export { inviters, PENDING_FIELDS, pendingColumn, toPendingGrimoires };
