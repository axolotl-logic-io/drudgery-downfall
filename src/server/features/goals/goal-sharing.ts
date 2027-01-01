import { eq, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const query = new QueryBuilder();

const SHARING_COLUMNS = {
  ownerId: goals.userId,
  ownerName: sql<string>`${query
    .select({ name: sql`coalesce(${users.name}, ${users.email})` })
    .from(users)
    .where(eq(users.id, goals.userId))}`,
  hasMembers: sql<boolean>`exists ${query
    .select({ goalId: goalMembers.goalId })
    .from(goalMembers)
    .where(eq(goalMembers.goalId, goals.id))}`,
} as const;
type SharingRow = Row<typeof SHARING_COLUMNS>;

function sharingOf(viewer: UserId, row: SharingRow): GoalSharing {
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
