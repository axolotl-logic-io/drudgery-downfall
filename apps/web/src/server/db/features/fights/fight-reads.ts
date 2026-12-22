// Reads the fights a user's activity replays.

import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { FIGHT_ID, type Fight } from "@/domain/fights/fight.ts";
import type { UserId } from "@/domain/ids.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { fighters, fightRecords } from "@/server/db/tables/fights.ts";
import { monsterById } from "@/shared/rules/fights/monsters.ts";

// The user's fights since their health began, oldest first. Each fight has
// one fighters row, for the user who started it.
async function readFights(
  db: Database,
  user: UserId,
  { since, now }: { readonly since: Date; readonly now: Date },
): Promise<readonly Fight[]> {
  const rows = await db
    .select({
      id: fightRecords.id,
      monster: fightRecords.monster,
      fledAt: fightRecords.fledAt,
      closedAt: fightRecords.closedAt,
      joinedAt: fighters.joinedAt,
      leftAt: fighters.leftAt,
      reason: fighters.reason,
    })
    .from(fightRecords)
    .innerJoin(
      fighters,
      and(eq(fighters.fightId, fightRecords.id), eq(fighters.userId, user)),
    )
    .where(
      and(
        eq(fightRecords.userId, user),
        isNull(fightRecords.deadline),
        gte(fightRecords.startedAt, since),
        lte(fightRecords.startedAt, now),
      ),
    )
    .orderBy(asc(fightRecords.startedAt), asc(fightRecords.id));
  return rows.flatMap((row) => {
    const monster = monsterById(row.monster);
    if (monster === undefined) {
      return [];
    }
    let { fledAt } = row;
    if (fledAt !== null && fledAt > now) {
      fledAt = null;
    }
    return [{ ...row, id: FIGHT_ID.parse(row.id), monster, fledAt }];
  });
}

export { readFights };
