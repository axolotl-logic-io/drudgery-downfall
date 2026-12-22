// Starts, flees and resumes a user's fights. Each change checks the user's
// replayed activity (src/server/db/features/health/health-reads.ts) in the
// transaction that saves it.
import { and, DrizzleQueryError, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { FIGHT_ID, type FightId } from "@/domain/fights/fight.ts";
import type { MonsterId } from "@/domain/fights/monsters.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  type ReplayRead,
  replayFrom,
} from "@/server/db/features/health/health-reads.ts";
import { lockAccountForWrite } from "@/server/db/shared/account-write-lock.ts";
import { getDb, type Transaction } from "@/server/db/shared/client.ts";
import { databaseNow } from "@/server/db/shared/database-clock.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { fighters, fightRecords } from "@/server/db/tables/fights.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { canHit, monsterById } from "@/shared/rules/fights/monsters.ts";

type FightChange =
  | {
      readonly kind: "start";
      readonly monster: MonsterId;
    }
  | {
      readonly kind: "flee" | "undo-flee";
      readonly fight: FightId;
    };

interface FightWrite {
  readonly user: UserId;
  readonly now: Date;
  readonly replay: ReplayRead;
}

// A fight that ended by a slaying or a defeat, or that the user fled, keeps
// its database slot until another fight needs it, so close it here. The
// closing time bounds replay even if a check-off that ended the fight is
// undone.
async function closeOpenFight(
  tx: Transaction,
  { openFight, results }: ReplayRead,
): Promise<"free" | "taken"> {
  if (openFight === undefined) {
    return "free";
  }
  const result = results.get(openFight.id);
  if (result === undefined) {
    return "taken";
  }
  const closedAt = new Date(result.endedAt.getTime() + 1);
  await tx
    .update(fightRecords)
    .set({ closedAt })
    .where(eq(fightRecords.id, openFight.id));
  await tx
    .update(fighters)
    .set({
      leftAt: sql`greatest(${fighters.joinedAt}, ${closedAt.toISOString()}::timestamptz)`,
      reason: "closed",
    })
    .where(and(eq(fighters.fightId, openFight.id), isNull(fighters.leftAt)));
  return "free";
}

async function startFight(
  tx: Transaction,
  { user, now, replay }: FightWrite,
  monsterId: MonsterId,
): Promise<"saved" | "unavailable"> {
  const { activity } = replay;
  const monster = monsterById(monsterId);
  if (
    activity.fight !== undefined ||
    activity.health === 0 ||
    monster === undefined ||
    !canHit(monster, activity.badlandsFightWork) ||
    monster.circle > activity.experience.circle ||
    (await closeOpenFight(tx, replay)) === "taken"
  ) {
    return "unavailable";
  }
  const [fight] = await tx
    .insert(fightRecords)
    .values({
      userId: user,
      startedBy: user,
      monster: monster.id,
      startedAt: now,
    })
    .returning({ id: fightRecords.id });
  await tx.insert(fighters).values({
    fightId: FIGHT_ID.parse(fight?.id),
    userId: user,
    joinedAt: now,
  });
  return "saved";
}

// Flees the fight the user is in, or resumes the one they fled last.
async function changeOpenFight(
  tx: Transaction,
  { now, replay: { activity, openFight, results } }: FightWrite,
  change: Extract<FightChange, { kind: "flee" | "undo-flee" }>,
): Promise<"saved" | "unavailable"> {
  if (openFight?.id !== change.fight) {
    return "unavailable";
  }
  const fighter = eq(fighters.fightId, change.fight);
  if (change.kind === "flee") {
    if (activity.fight?.id !== change.fight) {
      return "unavailable";
    }
    await tx
      .update(fighters)
      .set({ leftAt: now, reason: "fled" })
      .where(fighter);
    return "saved";
  }
  if (
    openFight.fledAt !== null ||
    openFight.reason !== "fled" ||
    activity.fight !== undefined ||
    activity.health === 0 ||
    results.get(change.fight)?.outcome === "slaying"
  ) {
    return "unavailable";
  }
  await tx.update(fighters).set({ leftAt: null, reason: null }).where(fighter);
  return "saved";
}

async function changeWithin(
  tx: Transaction,
  user: UserId,
  change: FightChange,
): Promise<"saved" | "unavailable"> {
  if ((await lockAccountForWrite(tx, user, "update")) === "missing") {
    return "unavailable";
  }
  const now = await databaseNow(tx, sql`statement_timestamp()`);
  const replay = await replayFrom(tx, user, now);
  if (change.kind === "start") {
    return startFight(tx, { user, now, replay }, change.monster);
  }
  return changeOpenFight(tx, { user, now, replay }, change);
}

const FIGHT_WRITE_RETRIES = 3;
const WRITE_CONFLICT = z.object({
  code: z.string(),
  constraint: z.string().optional(),
});

// The database's own error, under the query errors Drizzle wraps it in.
// Stops at an error it has already passed, in case the causes form a loop.
function databaseError(error: unknown): unknown {
  const passed = new Set<unknown>();
  let innermost = error;
  while (innermost instanceof DrizzleQueryError && !passed.has(innermost)) {
    passed.add(innermost);
    innermost = innermost.cause;
  }
  return innermost;
}

function canRetryFightWrite(error: unknown): boolean {
  const conflict = WRITE_CONFLICT.safeParse(databaseError(error)).data;
  // Concurrent starts can also surface as a uniqueness conflict when both
  // transactions took their snapshots before either acquired the account lock.
  return (
    conflict?.code === "40001" ||
    (conflict?.code === "23505" &&
      (conflict.constraint === "fights_one_open_home_idx" ||
        conflict.constraint === "fighters_one_active_idx"))
  );
}

async function saveFightChange(
  user: UserId,
  change: FightChange,
  retries: number,
): Promise<"saved" | "unavailable"> {
  try {
    return await getDb().transaction((tx) => changeWithin(tx, user, change), {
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
  const saved = await withAppErrors("change fight", () =>
    saveFightChange(user, change, FIGHT_WRITE_RETRIES),
  );
  if (saved === "saved") {
    expireReads({ accounts: [user] });
  }
  return saved;
}

export { changeFight };
