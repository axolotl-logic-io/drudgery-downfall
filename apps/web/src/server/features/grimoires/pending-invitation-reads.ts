// The quests a user is invited to, as a part of a page's statement.
import { and, asc, desc, eq, type SQL, sql } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { namedColumns } from "@/server/shared/db/json-columns.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  grimoireInvitationTo,
  grimoirePendingFor,
} from "@/server/shared/db/owner-scope.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const PENDING = z.array(
  z.object({
    questId: GRIMOIRE_ID,
    name: z.string(),
    status: z.enum(quests.status.enumValues),
    invitedAt: JSON_INSTANT,
    inviterName: z.string().nullable(),
    inviterEmail: z.string().nullable(),
  }),
);

// The user's invitations as a JSON column of any select. Only the select's
// first row holds them, so many rows don't repeat them. The select needs at
// least one row, even for a user with no open quest.
function pendingColumn(user: UserId): SQL<unknown> {
  const inviters = alias(users, "inviters");
  const pending = new QueryBuilder()
    .select(
      namedColumns({
        questId: quests.id,
        name: quests.name,
        status: quests.status,
        invitedAt: grimoireInvitations.createdAt,
        inviterName: inviters.name,
        inviterEmail: inviters.email,
      }),
    )
    .from(grimoireInvitations)
    .innerJoin(quests, eq(quests.id, grimoireInvitations.questId))
    .leftJoin(inviters, eq(inviters.id, grimoireInvitations.inviterId))
    .where(and(grimoireInvitationTo(user), grimoirePendingFor(user)))
    .orderBy(desc(grimoireInvitations.createdAt), asc(quests.id));
  return sql`case when row_number() over () = 1 then ${jsonRows(pending)} end`;
}

// The quests that pendingColumn read, the newest invitation first.
function toPendingGrimoires(
  rows: readonly { readonly pending: unknown }[],
): PendingGrimoire[] {
  const column = rows.find(({ pending }) => pending !== null)?.pending ?? [];
  return PENDING.parse(column).map(
    ({ inviterName, inviterEmail, ...invitation }) => {
      const invitedBy: string | undefined =
        inviterEmail === null
          ? undefined
          : displayName(inviterName, inviterEmail);
      return { ...invitation, invitedBy };
    },
  );
}

export { pendingColumn, toPendingGrimoires };
