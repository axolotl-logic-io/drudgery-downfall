import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { lures } from "@/server/shared/db/tables/lures.ts";

/** Gives a user a monster's lure for free, unless they own it. */
async function giveLure(user: UserId, monster: MonsterId): Promise<void> {
  await getDb()
    .insert(lures)
    .values({ ownerId: user, monster, price: 0, boughtAt: new Date() })
    .onConflictDoNothing();
}

export { giveLure };
