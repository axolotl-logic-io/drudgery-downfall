// Starts, flees and resumes a user's fights. Each change checks the user's
// replayed activity (src/server/db/features/health/health-reads.ts) in the
// transaction that saves it.
import { and, DrizzleQueryError, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { FIGHT_ID, type Fight, type FightId } from "@/domain/fights/fight.ts";
import type { MonsterId } from "@/domain/fights/monsters.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  type ReplayRead,
  replayFrom,
} from "@/server/db/features/health/health-reads.ts";
import { getDb, type Transaction } from "@/server/db/shared/client.ts";
import { databaseNow } from "@/server/db/shared/database-clock.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { fighters, fightRecords } from "@/server/db/tables/fights.ts";
import { users } from "@/server/db/tables/users.ts";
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

// Release the database slots once another fight needs them. The closing
// time bounds replay even if a check-off that ended the fight is undone.
async function closeFightSlot(
  tx: Transaction,
  fight: FightId,
  endedAt: Date,
): Promise<void> {
  const now = new Date(endedAt.getTime() + 1);
  await tx
    .update(fightRecords)
    .set({ closedAt: now })
    .where(and(eq(fightRecords.id, fight), isNull(fightRecords.closedAt)));
  await tx
    .update(fighters)
    .set({
      leftAt: sql`greatest(${fighters.joinedAt}, ${now.toISOString()}::timestamptz)`,
      reason: "closed",
    })
    .where(and(eq(fighters.fightId, fight), isNull(fighters.leftAt)));
}

// A fight that has ended, by a slaying or a flee, keeps its slot until
// closed, so close it here. Undoing a flee passes the fight it reopens. The
// slot stays taken while the user is still in a fight that hasn't ended.
async function releaseFightSlot(
  tx: Transaction,
  replay: ReplayRead,
  reopening?: FightId,
): Promise<"free" | "taken"> {
  const fight = replay.latest.find((each) => each.id !== reopening);
  if (fight === undefined) {
    return "free";
  }
  const result = replay.results.get(fight.id);
  if (result !== undefined) {
    await closeFightSlot(tx, fight.id, result.endedAt);
    return "free";
  }
  const fighter = fight.fighters.find(({ leftAt }) => leftAt === null);
  if (fighter === undefined) {
    return "free";
  }
  const defeat = replay.defeats.get(fighter.id);
  if (defeat === undefined) {
    return "taken";
  }
  await tx
    .update(fighters)
    .set({ leftAt: defeat, reason: "release" })
    .where(eq(fighters.id, fighter.id));
  return "free";
}

interface FightWrite {
  readonly user: UserId;
  readonly now: Date;
  readonly replay: ReplayRead;
}

async function startFight(
  tx: Transaction,
  { user, now, replay }: FightWrite,
  change: Extract<FightChange, { kind: "start" }>,
): Promise<FightId | undefined> {
  const { monster: monsterId } = change;
  const { activity } = replay;
  const monster = monsterById(monsterId);
  if (
    activity.fight !== undefined ||
    activity.health === 0 ||
    monster === undefined ||
    !canHit(monster, activity.badlandsFightWork) ||
    monster.circle > activity.experience.circle
  ) {
    return undefined;
  }
  if ((await releaseFightSlot(tx, replay)) === "taken") {
    return undefined;
  }
  const values = {
    startedBy: user,
    monster: monster.id,
    startedAt: now,
  };
  const [fight] = await tx
    .insert(fightRecords)
    .values({ ...values, userId: user })
    .returning({ id: fightRecords.id });
  const id = FIGHT_ID.parse(fight?.id);
  await tx
    .insert(fighters)
    .values({ fightId: id, userId: user, joinedAt: now });
  return id;
}

async function undoFlee(
  tx: Transaction,
  { user, replay }: FightWrite,
  fight: Fight,
): Promise<"resumed" | "unavailable"> {
  if (
    fight.fledAt !== null ||
    replay.activity.fight !== undefined ||
    replay.activity.health === 0
  ) {
    return "unavailable";
  }
  const result = replay.results.get(fight.id);
  if (result?.outcome === "slaying") {
    return "unavailable";
  }
  const [latest] = await tx
    .select()
    .from(fighters)
    .where(eq(fighters.userId, user))
    .orderBy(desc(fighters.joinedAt), desc(fighters.leftAt))
    .limit(1);
  if (
    latest?.fightId !== fight.id ||
    latest.reason !== "fled" ||
    latest.leftAt === null
  ) {
    return "unavailable";
  }
  if ((await releaseFightSlot(tx, replay, fight.id)) === "taken") {
    return "unavailable";
  }
  await tx
    .update(fighters)
    .set({ leftAt: null, reason: null })
    .where(eq(fighters.id, latest.id));
  return "resumed";
}

async function changeWithin(
  tx: Transaction,
  user: UserId,
  change: FightChange,
): Promise<FightId | undefined> {
  const [me] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, user))
    .for("update");
  if (me === undefined) {
    return undefined;
  }
  const now = await databaseNow(tx, sql`statement_timestamp()`);
  const replay = await replayFrom(tx, user, now);
  const { activity } = replay;
  if (change.kind === "start") {
    return startFight(tx, { user, now, replay }, change);
  }
  const fight = replay.latest.find(({ id }) => id === change.fight);
  if (fight === undefined) {
    return undefined;
  }
  if (change.kind === "undo-flee") {
    const undone = await undoFlee(tx, { user, now, replay }, fight);
    if (undone === "resumed") {
      return fight.id;
    }
    return undefined;
  }
  if (activity.fight?.id !== fight.id) {
    return undefined;
  }
  const [departing] = await tx
    .update(fighters)
    .set({ leftAt: now, reason: "fled" })
    .where(
      and(
        eq(fighters.fightId, fight.id),
        eq(fighters.userId, user),
        isNull(fighters.leftAt),
      ),
    )
    .returning({ id: fighters.id });
  if (departing !== undefined) {
    return fight.id;
  }
  return undefined;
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
): Promise<FightId | undefined> {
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
  if (saved === undefined) {
    return "unavailable";
  }
  expireReads({
    accounts: [user],
  });
  return "saved";
}

export { changeFight };
