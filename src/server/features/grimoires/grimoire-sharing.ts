import { eq, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const query = new QueryBuilder();

const SHARING_COLUMNS = {
  ownerId: grimoires.userId,
  ownerName: sql<string>`${query
    .select({ name: sql`coalesce(${users.name}, ${users.email})` })
    .from(users)
    .where(eq(users.id, grimoires.userId))}`,
  hasMembers: sql<boolean>`exists ${query
    .select({ grimoireId: grimoireMembers.grimoireId })
    .from(grimoireMembers)
    .where(eq(grimoireMembers.grimoireId, grimoires.id))}`,
} as const;
type SharingRow = Row<typeof SHARING_COLUMNS>;

function sharingOf(viewer: UserId, row: SharingRow): GrimoireSharing {
  if (row.ownerId !== viewer) {
    return { kind: "joined", owner: row.ownerName };
  }
  if (row.hasMembers) {
    return { kind: "shared" };
  }
  return { kind: "private" };
}

export type { SharingRow };
export { SHARING_COLUMNS, sharingOf };
