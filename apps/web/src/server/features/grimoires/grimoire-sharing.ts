// Reads how each quest is shared, alongside the quest, for whoever it is
// open to: whether it has members, and whose it is. Lists of quests, the
// quest to continue and the Quick Add choice show it, since a private
// quest and a multi-user one often have the same name.

import { type SQL, sql } from "drizzle-orm";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface SharingRow {
  readonly ownerId: string;
  readonly ownerName: string | null;
  readonly hasMembers: boolean;
}

// The columns sharingOf reads, selected with a quest's own.
const SHARING_COLUMNS: {
  readonly ownerId: typeof quests.userId;
  readonly ownerName: SQL<string | null>;
  readonly hasMembers: SQL<boolean>;
} = {
  ownerId: quests.userId,
  ownerName: sql<
    string | null
  >`(select coalesce(${users.name}, ${users.email}) from ${users} where ${users.id} = ${quests.userId})`,
  hasMembers: sql<boolean>`exists (select 1 from ${grimoireMembers} where ${grimoireMembers.questId} = ${quests.id})`,
};

// How the quest a row was read with is shared, as viewer sees it.
function sharingOf(viewer: UserId, row: SharingRow): GrimoireSharing {
  if (row.ownerId !== viewer) {
    return { kind: "joined", owner: row.ownerName ?? "" };
  }
  if (row.hasMembers) {
    return { kind: "shared" };
  }
  return { kind: "private" };
}

export type { SharingRow };
export { SHARING_COLUMNS, sharingOf };
