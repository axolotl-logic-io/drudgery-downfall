// Starts, flees and resumes a user's fights. Each change checks the user's
// replayed activity (src/server/features/health/activity-replay.ts) in the
// transaction that saves it.
import { DrizzleQueryError, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Fight, FightId } from "@/domain/features/fights/fight.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { canHit, monsterById } from "@/rules/features/fights/monsters.ts";
import {
  type ReplayRead,
  replayFrom,
} from "@/server/features/health/activity-replay.ts";
import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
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

// When a fight that ended by a slaying or a defeat, or that the user fled,
// closes. It keeps its database slot until another fight needs it.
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
  const fight = {
    userId: user,
    monster: monster.id,
    startedAt: now,
  };
  if (openFight === undefined) {
    await tx.insert(fightRecords).values(fight);
    return "saved";
  }
  const closedAt = closingTime(openFight, results);
  if (closedAt === undefined) {
    return "unavailable";
  }
  // The new fight reads the closed one, so the slot is free by then
  // (fights_one_open_home_idx).
  const close = tx
    .update(fightRecords)
    .set({ closedAt })
    .where(eq(fightRecords.id, openFight.id))
    .returning({ id: fightRecords.id });
  await tx.execute(sql`
    with closed as ${close}
    insert into ${fightRecords} (user_id, monster, started_at)
    select ${user}, ${monster.id}, ${databaseInstant(now)} from closed
  `);
  return "saved";
}

// Flees the fight the user is in, or resumes the one they fled last.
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
  // The fight runs again, so its result goes. A build without results leaves it
  // there during a release, and the fight then shows as fled until the user
  // starts another.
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
  // Serializable isolation reads one snapshot, taken before this waits for
  // the account. A change saved meanwhile fails the write, which retries.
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
  const saved = await withAppErrors("changeFight", () =>
    saveFightChange(user, change, FIGHT_WRITE_RETRIES),
  );
  // An "unavailable" result can mean the page is out of date, so its reads
  // expire to show what is there now.
  expireReads({ accounts: [user] });
  return saved;
}

export { changeFight };
