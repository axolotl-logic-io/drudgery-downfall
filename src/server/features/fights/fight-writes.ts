import { eq, sql } from "drizzle-orm";
import type { Fight, FightId } from "@/domain/features/fights/fight.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { canHit, monsterById } from "@/rules/features/fights/monsters.ts";
import { type ReplayRead, replayFrom } from "@/server/features/health/activity-replay.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import {
  isTransactionConflict,
  postgresError,
  UNIQUE_VIOLATION,
} from "@/server/shared/errors/database-errors.ts";

type FightChange =
  | {
      readonly kind: "start";
      readonly monster: MonsterId;
    }
  | {
      readonly kind: "flee" | "undo-flee";
      readonly fight: FightId;
    };

function closingTime({ id }: Fight, results: ReplayRead["results"]): Date | undefined {
  const result = results.get(id);
  return result && new Date(result.endedAt.getTime() + 1);
}

async function startFight(
  tx: Transaction,
  user: UserId,
  { now, activity, openFight, results }: ReplayRead,
  monsterId: MonsterId,
): Promise<WriteResult<"unavailable">> {
  const monster = monsterById(monsterId);
  if (
    activity.fight !== undefined ||
    activity.health === 0 ||
    monster === undefined ||
    monster.skirmish !== undefined ||
    !canHit(monster, activity.badlandsFightWork) ||
    monster.circle > activity.experience.circle
  ) {
    return { kind: "unavailable" };
  }
  if (openFight !== undefined) {
    const closedAt = closingTime(openFight, results);
    if (closedAt === undefined) {
      return { kind: "unavailable" };
    }
    await tx.update(fightRecords).set({ closedAt }).where(eq(fightRecords.id, openFight.id));
  }
  await tx.insert(fightRecords).values({ userId: user, monster: monster.id, startedAt: now });
  return { kind: "saved" };
}

async function changeOpenFight(
  tx: Transaction,
  { now, activity, openFight, results }: ReplayRead,
  change: Extract<FightChange, { kind: "flee" | "undo-flee" }>,
): Promise<WriteResult<"unavailable">> {
  if (openFight?.id !== change.fight) {
    return { kind: "unavailable" };
  }
  const fight = eq(fightRecords.id, change.fight);
  if (change.kind === "flee") {
    if (activity.fight?.id !== change.fight) {
      return { kind: "unavailable" };
    }
    await tx.update(fightRecords).set({ fledAt: now }).where(fight);
    return { kind: "saved" };
  }
  if (
    openFight.fledAt === null ||
    activity.fight !== undefined ||
    activity.health === 0 ||
    results.get(change.fight)?.outcome === "slaying"
  ) {
    return { kind: "unavailable" };
  }
  await tx.update(fightRecords).set({ fledAt: null, result: null }).where(fight);
  return { kind: "saved" };
}

async function changeWithin(
  tx: Transaction,
  user: UserId,
  change: FightChange,
): Promise<WriteResult<"unavailable">> {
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
    (conflict?.code === UNIQUE_VIOLATION && conflict.constraint === "fights_one_open_home_idx")
  );
}

function changeFight(user: UserId, change: FightChange): Promise<WriteResult<"unavailable">> {
  return saveChange(
    {
      name: "changeFight",
      user,
      changed: { accounts: [user] },
      isolationLevel: "serializable",
      retries: FIGHT_WRITE_RETRIES,
      canRetry: canRetryFightWrite,
    },
    (tx) => changeWithin(tx, user, change),
  );
}

export { changeFight };
