import { and, eq, isNull, ne, sql } from "drizzle-orm";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import {
  type FighterId,
  SKIRMISH_CODE,
  SKIRMISH_ID,
  type SkirmishCode,
  type SkirmishFacts,
  type SkirmishId,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { canHit, monsterById } from "@/rules/features/fights/monsters.ts";
import { canReturn, isPresent, skirmishState } from "@/rules/features/skirmishes/skirmish-state.ts";
import { type ReplayRead, replayFrom } from "@/server/features/health/activity-replay.ts";
import { saveStays } from "@/server/features/skirmishes/ended-stays.ts";
import { settleSkirmish } from "@/server/features/skirmishes/skirmish-hits.ts";
import {
  isSkirmish,
  readSkirmishRecord,
  type SkirmishRecord,
  type WhichSkirmish,
} from "@/server/features/skirmishes/skirmish-record.ts";
import { followSchedule } from "@/server/features/timer/current-timer-writes.ts";
import { randomCode } from "@/server/shared/crypto.ts";
import { lockAccounts } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import {
  isTransactionConflict,
  postgresError,
  UNIQUE_VIOLATION,
} from "@/server/shared/errors/database-errors.ts";
import { SKIRMISH_CODE_CHARACTERS, SKIRMISH_CODE_LENGTH } from "@/shared/constants/skirmishes.ts";

interface NewSkirmish {
  readonly monster: MonsterId;
  /** The timer of a live fight. A correspondence fight has none. */
  readonly timer: TimerDurations | undefined;
}

/** Why someone can't fight in a skirmish now. */
type FighterRefusal = "busy" | "dead";

type StartResult =
  | { readonly kind: "saved"; readonly code: SkirmishCode }
  | { readonly kind: FighterRefusal | "unavailable" };

type JoinRefusal = FighterRefusal | "missing" | "ended" | "closed" | "removed";

type FighterChange =
  | { readonly kind: "flee" | "undo-flee"; readonly skirmish: SkirmishId }
  | { readonly kind: "open" | "close"; readonly skirmish: SkirmishId }
  | { readonly kind: "remove"; readonly fighter: FighterId };

const WRITE_RETRIES = 3;

function canRetry(error: unknown): boolean {
  return isTransactionConflict(error) || postgresError(error)?.code === UNIQUE_VIOLATION;
}

function saveSkirmish<Result extends { readonly kind: string }>(
  name: string,
  user: UserId,
  work: (tx: Transaction, accounts: UserId[]) => Promise<Result>,
): Promise<Result> {
  const accounts = [user];
  return saveChange(
    {
      name,
      user,
      changed: { accounts },
      retries: WRITE_RETRIES,
      canRetry,
    },
    (tx) => work(tx, accounts),
  );
}

function replayNow(tx: Transaction, user: UserId): Promise<ReplayRead> {
  return replayFrom(tx, user, { clock: sql`statement_timestamp()` });
}

/**
 * Locks the user before the skirmish, as every write does. It reads only after
 * both locks, so it knows about every change before it.
 */
async function lockedFor(
  tx: Transaction,
  user: UserId,
  which: WhichSkirmish,
): Promise<ReplayRead & { readonly record: SkirmishRecord | undefined }> {
  await lockAccounts(tx, [user]);
  await tx
    .select({ id: skirmishes.id })
    .from(skirmishes)
    .where(isSkirmish(which))
    .for("no key update");
  const replay = await replayNow(tx, user);
  return { ...replay, record: await readSkirmishRecord(tx, which) };
}

function fighterRefusal({ skirmish, health }: ReplayRead["activity"]): FighterRefusal | undefined {
  if (skirmish?.isFighting === true) {
    return "busy";
  }
  return health === 0 ? "dead" : undefined;
}

/** Sets the fighter's own timer to a live fight's. A correspondence fight has none. */
async function syncTimer(
  tx: Transaction,
  user: UserId,
  { timer, startedAt }: Pick<SkirmishFacts, "timer" | "startedAt">,
  now: Date,
): Promise<void> {
  if (timer !== undefined) {
    const { workMinutes, breakMinutes } = timer;
    const schedule = { workMinutes, breakMinutes, startMs: startedAt.getTime() };
    await followSchedule(tx, user, schedule, now);
  }
}

function startSkirmish(
  user: UserId,
  { monster: monsterId, timer }: NewSkirmish,
): Promise<StartResult> {
  return saveSkirmish("startSkirmish", user, async (tx, accounts): Promise<StartResult> => {
    await lockAccounts(tx, [user]);
    const { now, activity, unsavedResults } = await replayNow(tx, user);
    const monster = monsterById(monsterId);
    if (
      monster === undefined ||
      monster.circle > activity.experience.circle ||
      !canHit(monster, activity.fightWork)
    ) {
      return { kind: "unavailable" };
    }
    const refusal = fighterRefusal(activity);
    if (refusal !== undefined) {
      return { kind: refusal };
    }
    await saveStays(tx, [user], unsavedResults);
    accounts.push(...(await settleSkirmish(tx, activity.skirmish?.id)));
    const id = SKIRMISH_ID.parse(crypto.randomUUID());
    const code = SKIRMISH_CODE.parse(randomCode(SKIRMISH_CODE_CHARACTERS, SKIRMISH_CODE_LENGTH));
    const skirmish = tx.$with("skirmish").as(
      tx.insert(skirmishes).values({
        id,
        code,
        hostId: user,
        monster: monster.id,
        workMinutes: timer?.workMinutes ?? null,
        breakMinutes: timer?.breakMinutes ?? null,
        startedAt: now,
      }),
    );
    await tx
      .with(skirmish)
      .insert(skirmishFighters)
      .values({ skirmishId: id, userId: user, joinedAt: now });
    await syncTimer(tx, user, { timer, startedAt: now }, now);
    return { kind: "saved", code };
  });
}

function joinSkirmish(user: UserId, code: SkirmishCode): Promise<WriteResult<JoinRefusal>> {
  return saveSkirmish(
    "joinSkirmish",
    user,
    async (tx, accounts): Promise<WriteResult<JoinRefusal>> => {
      const { now, activity, unsavedResults, record } = await lockedFor(tx, user, { code });
      if (record === undefined) {
        return { kind: "missing" };
      }
      if (record.state.result !== undefined) {
        return { kind: "ended" };
      }
      const stays = record.fighters.filter(({ userId }) => userId === user);
      if (stays.some(({ isRemoved }) => isRemoved)) {
        return { kind: "removed" };
      }
      if (isPresent(stays, now)) {
        return { kind: "saved" };
      }
      if (!record.isOpen) {
        return { kind: "closed" };
      }
      const refusal = fighterRefusal(activity);
      if (refusal !== undefined) {
        return { kind: refusal };
      }
      await saveStays(tx, [user], unsavedResults);
      if (activity.skirmish?.id !== record.id) {
        accounts.push(...(await settleSkirmish(tx, activity.skirmish?.id)));
      }
      await tx
        .insert(skirmishFighters)
        .values({ skirmishId: record.id, userId: user, joinedAt: now });
      await syncTimer(tx, user, record.facts, now);
      return { kind: "saved" };
    },
  );
}

type Change = WriteResult<"unavailable">;

async function flee(
  tx: Transaction,
  user: UserId,
  skirmishId: SkirmishId,
  accounts: UserId[],
): Promise<Change> {
  const { now, activity, record } = await lockedFor(tx, user, { id: skirmishId });
  if (
    record === undefined ||
    activity.skirmish?.id !== skirmishId ||
    !activity.skirmish.isFighting
  ) {
    return { kind: "unavailable" };
  }
  if (record.hostId === user) {
    await tx
      .update(skirmishes)
      .set({ endedAt: now, outcome: "fled" })
      .where(eq(skirmishes.id, skirmishId));
    accounts.push(...record.fighters.map(({ userId }) => userId));
    return { kind: "saved" };
  }
  await tx
    .update(skirmishFighters)
    .set({ leftAt: now })
    .where(
      and(
        eq(skirmishFighters.skirmishId, skirmishId),
        eq(skirmishFighters.userId, user),
        isNull(skirmishFighters.leftAt),
      ),
    );
  return { kind: "saved" };
}

/**
 * Lets a host who fled alone take it back. Once a host has ended the fight for
 * other people, it stays over.
 */
async function reopen(
  tx: Transaction,
  user: UserId,
  { id, facts, fighters, now }: SkirmishRecord,
): Promise<Change> {
  const { result } = facts;
  const stay = result && fighters.findLast(({ userId }) => userId === user);
  if (result?.outcome !== "fled" || stay === undefined) {
    return { kind: "unavailable" };
  }
  const { endedAt } = result;
  const wasAlone = fighters.every((each) => each.userId === user || !isPresent([each], endedAt));
  const state = skirmishState({ ...facts, result: undefined }, now);
  if (!wasAlone || state.result !== undefined || !canReturn({ ...stay, leftAt: endedAt }, state)) {
    return { kind: "unavailable" };
  }
  await tx.update(skirmishes).set({ endedAt: null, outcome: null }).where(eq(skirmishes.id, id));
  await tx.update(skirmishFighters).set({ result: null }).where(eq(skirmishFighters.id, stay.id));
  await syncTimer(tx, user, facts, now);
  return { kind: "saved" };
}

async function undoFlee(tx: Transaction, user: UserId, skirmishId: SkirmishId): Promise<Change> {
  const { activity, record } = await lockedFor(tx, user, { id: skirmishId });
  if (
    record === undefined ||
    activity.skirmish?.id !== skirmishId ||
    activity.skirmish.isFighting
  ) {
    return { kind: "unavailable" };
  }
  if (record.hostId === user) {
    return activity.health === 0 ? { kind: "unavailable" } : await reopen(tx, user, record);
  }
  const stay = record.fighters.findLast(({ userId }) => userId === user);
  if (
    record.state.result !== undefined ||
    stay === undefined ||
    stay.isRemoved ||
    !canReturn(stay, record.state)
  ) {
    return { kind: "unavailable" };
  }
  await tx
    .update(skirmishFighters)
    .set({ leftAt: null, result: null })
    .where(eq(skirmishFighters.id, stay.id));
  await syncTimer(tx, user, record.facts, record.now);
  return { kind: "saved" };
}

async function openToFighters(
  tx: Transaction,
  user: UserId,
  skirmishId: SkirmishId,
  isOpen: boolean,
): Promise<Change> {
  const changed = await tx
    .update(skirmishes)
    .set({ isOpen })
    .where(
      and(eq(skirmishes.id, skirmishId), eq(skirmishes.hostId, user), isNull(skirmishes.endedAt)),
    )
    .returning({ id: skirmishes.id });
  return { kind: changed.length > 0 ? "saved" : "unavailable" };
}

async function removeFighter(
  tx: Transaction,
  user: UserId,
  fighter: FighterId,
  accounts: UserId[],
): Promise<Change> {
  const [hosted] = await tx
    .select({ id: skirmishes.id })
    .from(skirmishes)
    .innerJoin(skirmishFighters, eq(skirmishFighters.skirmishId, skirmishes.id))
    .where(
      and(
        eq(skirmishFighters.id, fighter),
        eq(skirmishes.hostId, user),
        isNull(skirmishes.endedAt),
      ),
    )
    .for("no key update", { of: skirmishes });
  if (hosted === undefined) {
    return { kind: "unavailable" };
  }
  const [removed] = await tx
    .update(skirmishFighters)
    .set({ leftAt: sql`statement_timestamp()`, isRemoved: true })
    .where(
      and(
        eq(skirmishFighters.id, fighter),
        isNull(skirmishFighters.leftAt),
        ne(skirmishFighters.userId, user),
      ),
    )
    .returning({ userId: skirmishFighters.userId });
  if (removed === undefined) {
    return { kind: "unavailable" };
  }
  accounts.push(removed.userId);
  return { kind: "saved" };
}

function changeSkirmish(user: UserId, change: FighterChange): Promise<Change> {
  return saveSkirmish("changeSkirmish", user, (tx, accounts) => {
    switch (change.kind) {
      case "flee":
        return flee(tx, user, change.skirmish, accounts);
      case "undo-flee":
        return undoFlee(tx, user, change.skirmish);
      case "open":
      case "close":
        return openToFighters(tx, user, change.skirmish, change.kind === "open");
      case "remove":
        return removeFighter(tx, user, change.fighter, accounts);
      default:
        return change satisfies never;
    }
  });
}

export type { FighterChange, JoinRefusal, NewSkirmish, StartResult };
export { changeSkirmish, joinSkirmish, startSkirmish };
