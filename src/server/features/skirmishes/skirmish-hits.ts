import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { readSkirmishRecord } from "@/server/features/skirmishes/skirmish-record.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";

interface Work {
  readonly damageTo: (monster: Monster) => number;
  readonly now?: Date | undefined;
  /** When the work was due. Work due before the user joined can't hit. */
  readonly due?: Date | undefined;
}

/**
 * Finds the skirmish whose monster the user's work hurts. It locks the skirmish
 * until the transaction ends, so the hit that kills the monster knows about
 * every hit before it.
 */
async function skirmishToHit(
  tx: Transaction,
  user: UserId,
  { damageTo, now, due }: Work,
): Promise<SkirmishId | undefined> {
  const [open] = await tx
    .select({
      id: skirmishes.id,
      monster: skirmishes.monster,
      joinedAt: skirmishFighters.joinedAt,
    })
    .from(skirmishes)
    .innerJoin(skirmishFighters, eq(skirmishFighters.skirmishId, skirmishes.id))
    .where(
      and(
        eq(skirmishFighters.userId, user),
        isNull(skirmishFighters.leftAt),
        isNull(skirmishes.endedAt),
      ),
    )
    .orderBy(desc(skirmishFighters.joinedAt))
    .limit(1)
    .for("no key update", { of: skirmishes });
  const monster = open && monsterById(open.monster);
  if (
    open === undefined ||
    monster === undefined ||
    damageTo(monster) <= 0 ||
    (due !== undefined && due <= open.joinedAt)
  ) {
    return undefined;
  }
  const clock = now === undefined ? sql`statement_timestamp()` : databaseInstant(now);
  const { activity } = await replayFrom(tx, user, { clock });
  const { skirmish, health } = activity;
  return skirmish?.id === open.id && skirmish.isFighting && health > 0 ? open.id : undefined;
}

/**
 * Saves how a skirmish ended, if it has, so later changes to its hits can't
 * reopen it. Returns the people whose activity that changes.
 */
async function settleSkirmish(
  tx: Transaction,
  id: SkirmishId | null | undefined,
): Promise<readonly UserId[]> {
  const record = id ? await readSkirmishRecord(tx, { id }) : undefined;
  const result = record?.state.result;
  if (record === undefined || result === undefined || record.isSaved) {
    return [];
  }
  await tx
    .update(skirmishes)
    .set(result)
    .where(and(eq(skirmishes.id, record.id), isNull(skirmishes.endedAt)));
  return record.fighters.map(({ userId }) => userId);
}

export type { Work };
export { settleSkirmish, skirmishToHit };
