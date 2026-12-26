import { eq, sql } from "drizzle-orm";
import type { Fight, FightId } from "@/domain/features/fights/fight.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { canHit, monsterById } from "@/rules/features/fights/monsters.ts";
import {
  type ReplayRead,
  replayFrom,
} from "@/server/features/health/activity-replay.ts";
import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import {
  isTransactionConflict,
  postgresError,
  UNIQUE_VIOLATION,
} from "@/server/shared/errors/database-errors.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

type FightChange =
  | {
      readonly kind: "start";
      readonly monster: MonsterId;
    }
  | {
      readonly kind: "flee" | "undo-flee";
      readonly fight: FightId;
    };

function closingTime(
  { id }: Fight,
  results: ReplayRead["results"],
): Date | undefined {
  const result = results.get(id);
  return result && new Date(result.endedAt.getTime() + 1);
}

async function startFight(
  tx: Transaction,
  user: UserId,
  { now, activity, openFight, results }: ReplayRead,
  monsterId: MonsterId,
): Promise<"saved" | "unavailable"> {
  const monster = monsterById(monsterId);
  if (
    activity.fight !== undefined ||
    activity.health === 0 ||
    monster === undefined ||
    !canHit(monster, activity.badlandsFightWork) ||
    monster.circle > activity.experience.circle
  ) {
    return "unavailable";
  }
  if (openFight !== undefined) {
    const closedAt = closingTime(openFight, results);
    if (closedAt === undefined) {
      return "unavailable";
    }
    await tx
      .update(fightRecords)
      .set({ closedAt })
      .where(eq(fightRecords.id, openFight.id));
  }
  await tx
    .insert(fightRecords)
    .values({ userId: user, monster: monster.id, startedAt: now });
  return "saved";
}

async function changeOpenFight(
  tx: Transaction,
  { now, activity, openFight, results }: ReplayRead,
  change: Extract<FightChange, { kind: "flee" | "undo-flee" }>,
): Promise<"saved" | "unavailable"> {
  if (openFight?.id !== change.fight) {
    return "unavailable";
  }
  const fight = eq(fightRecords.id, change.fight);
  if (change.kind === "flee") {
    if (activity.fight?.id !== change.fight) {
      return "unavailable";
    }
    await tx.update(fightRecords).set({ fledAt: now }).where(fight);
    return "saved";
  }
  if (
    openFight.fledAt === null ||
    activity.fight !== undefined ||
    activity.health === 0 ||
    results.get(change.fight)?.outcome === "slaying"
  ) {
    return "unavailable";
  }
  await tx
    .update(fightRecords)
    .set({ fledAt: null, result: null })
    .where(fight);
  return "saved";
}

async function changeWithin(
  tx: Transaction,
  user: UserId,
  change: FightChange,
): Promise<"saved" | "unavailable"> {
  const replay = await replayFrom(tx, user, {
    clock: sql`statement_timestamp()`,
    isLocked: true,
  });
  if (change.kind === "start") {
    return startFight(tx, user, replay, change.monster);
  }
  return changeOpenFight(tx, replay, change);
}

const FIGHT_WRITE_RETRIES = 3;

function canRetryFightWrite(error: unknown): boolean {
  const conflict = postgresError(error);
  return (
    isTransactionConflict(error) ||
    (conflict?.code === UNIQUE_VIOLATION &&
      conflict.constraint === "fights_one_open_home_idx")
  );
}

async function saveFightChange(
  user: UserId,
  change: FightChange,
  retries: number,
): Promise<"saved" | "unavailable"> {
  try {
    return await inTransaction((tx) => changeWithin(tx, user, change), {
      isolationLevel: "serializable",
    });
  } catch (error) {
    if (retries > 0 && canRetryFightWrite(error)) {
      return saveFightChange(user, change, retries - 1);
    }
    throw error;
  }
}

async function changeFight(
  user: UserId,
  change: FightChange,
): Promise<"saved" | "unavailable"> {
  const saved = await withAppErrors(
    "changeFight",
    () => saveFightChange(user, change, FIGHT_WRITE_RETRIES),
    user,
  );
  expireReads({ accounts: [user] });
  return saved;
}

export { changeFight };
