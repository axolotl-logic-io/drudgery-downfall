import { sql } from "drizzle-orm";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { lockAccounts } from "@/server/shared/db/account-write-lock.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { lures } from "@/server/shared/db/tables/lures.ts";

/**
 * Buys the lure of a monster, which unlocks it. Someone who owns it
 * already, as after a press in another tab, pays nothing more.
 */
function buyLure(user: UserId, monsterId: MonsterId): Promise<WriteResult<"too-expensive">> {
  return saveChange(
    { name: "buyLure", user, changed: { accounts: [user] } },
    async (tx): Promise<WriteResult<"too-expensive">> => {
      await lockAccounts(tx, [user]);
      const { now, activity } = await replayFrom(tx, user, { clock: sql`statement_timestamp()` });
      const offer = activity.bestiary.find(
        ({ monster, locked }) => locked && monster.id === monsterId,
      );
      if (offer === undefined) {
        return { kind: "saved" };
      }
      const price = offer.monster.lurePrice;
      if (price > activity.gold) {
        return { kind: "too-expensive" };
      }
      await tx.insert(lures).values({ ownerId: user, monster: monsterId, price, boughtAt: now });
      return { kind: "saved" };
    },
  );
}

export { buyLure };
