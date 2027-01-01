import type {
  SkirmishAttack,
  SkirmishFacts,
  SkirmishHit,
  SkirmishResult,
  SkirmishState,
  Stay,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";

interface Rounds extends TimerDurations {
  readonly startedAt: Date;
}

/** Damage comes in hundredths, because each word counts. */
const DAMAGE_PARTS = 100;

function roundsOf({ timer, startedAt }: SkirmishFacts): Rounds | undefined {
  return timer && { ...timer, startedAt };
}

function roundAt({ startedAt, workMinutes, breakMinutes }: Rounds, at: Date): number {
  const roundMs = (workMinutes + breakMinutes) * MS_PER_MINUTE;
  return Math.floor(Math.max(0, at.getTime() - startedAt.getTime()) / roundMs) + 1;
}

/** The monster attacks as the round's break ends. */
function attackOf({ startedAt, workMinutes, breakMinutes }: Rounds, round: number): SkirmishAttack {
  const roundMs = (workMinutes + breakMinutes) * MS_PER_MINUTE;
  const at = new Date(startedAt.getTime() + round * roundMs);
  return { round, breakStartedAt: new Date(at.getTime() - breakMinutes * MS_PER_MINUTE), at };
}

function damageOf(hits: readonly SkirmishHit[]): number {
  const damage = hits.reduce((sum, hit) => sum + hit.damage, 0);
  return Math.round(damage * DAMAGE_PARTS) / DAMAGE_PARTS;
}

function slainAt(skirmish: SkirmishFacts, hits: readonly SkirmishHit[]): Date | undefined {
  let left = Math.round(skirmish.monster.hitPoints * DAMAGE_PARTS);
  return hits.find(({ damage }) => {
    left -= Math.round(damage * DAMAGE_PARTS);
    return left <= 0;
  })?.at;
}

function idleAt(rounds: Rounds, hits: readonly SkirmishHit[]): Date {
  let lastRound = 0;
  for (const { at } of hits) {
    const round = roundAt(rounds, at);
    if (round > lastRound + IDLE_ROUNDS) {
      break;
    }
    lastRound = round;
  }
  return attackOf(rounds, lastRound + IDLE_ROUNDS).at;
}

function resultOf(
  skirmish: SkirmishFacts,
  hits: readonly SkirmishHit[],
  now: Date,
): SkirmishResult | undefined {
  if (skirmish.result !== undefined) {
    return skirmish.result.endedAt <= now ? skirmish.result : undefined;
  }
  const slain = slainAt(skirmish, hits);
  const rounds = roundsOf(skirmish);
  const idle = rounds && idleAt(rounds, hits);
  if (slain !== undefined && (idle === undefined || slain < idle)) {
    return { outcome: "slaying", endedAt: slain };
  }
  return idle !== undefined && idle <= now ? { outcome: "idle", endedAt: idle } : undefined;
}

function leftAfter({ monster }: SkirmishFacts, hits: readonly SkirmishHit[]): number {
  return Math.round((monster.hitPoints - damageOf(hits)) * DAMAGE_PARTS) / DAMAGE_PARTS;
}

interface Attacks {
  readonly attacks: readonly SkirmishAttack[];
  readonly next: SkirmishAttack | undefined;
}

const NO_ATTACKS: Attacks = { attacks: [], next: undefined };

function attacksUntil(rounds: Rounds, until: Date): Attacks {
  const attacks: SkirmishAttack[] = [];
  let next = attackOf(rounds, 1);
  while (next.at <= until) {
    attacks.push(next);
    next = attackOf(rounds, next.round + 1);
  }
  return { attacks, next };
}

/** Works out how a skirmish stands at a moment from its timer and its hits. */
function skirmishState<Hit extends SkirmishHit>(
  skirmish: SkirmishFacts<Hit>,
  now: Date,
): SkirmishState<Hit> {
  const hits = skirmish.hits
    .filter(({ at }) => at <= now)
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());
  const result = resultOf(skirmish, hits, now);
  const until = result?.endedAt ?? now;
  const rounds = roundsOf(skirmish);
  const { attacks, next } = rounds === undefined ? NO_ATTACKS : attacksUntil(rounds, until);
  const landed = hits.filter(({ at }) => at <= until);
  return {
    // An idle skirmish ends as its last round does.
    round: result?.outcome === "idle" ? attacks.at(-1)?.round : next?.round,
    // A task taken back after the monster died doesn't revive it.
    hitPointsLeft:
      result?.outcome === "slaying" ? 0 : Math.max(1 / DAMAGE_PARTS, leftAfter(skirmish, landed)),
    attacks,
    nextAttack: next,
    result,
    lastHit: landed.at(-1),
  };
}

/** The timer that a live fight's rounds follow. A correspondence fight has none. */
function scheduleOf({
  timer,
  startedAt,
}: Pick<SkirmishFacts, "timer" | "startedAt">): TimerSchedule | undefined {
  return (
    timer && {
      workMinutes: timer.workMinutes,
      breakMinutes: timer.breakMinutes,
      startMs: startedAt.getTime(),
    }
  );
}

function isPresent(stays: readonly Stay[], at: Date): boolean {
  return stays.some(({ joinedAt, leftAt }) => joinedAt <= at && (leftAt === null || at < leftAt));
}

/** An attack spares anyone who joined during the break. */
function isHitBy(stays: readonly Stay[], { breakStartedAt, at }: SkirmishAttack): boolean {
  return isPresent(stays, breakStartedAt) && isPresent(stays, at);
}

/** Whether someone who fled can take it back, which they can until the monster attacks again. */
function canReturn({ leftAt }: Stay, { attacks }: Pick<SkirmishState, "attacks">): boolean {
  return leftAt !== null && !attacks.some(({ at }) => at >= leftAt);
}

export { canReturn, damageOf, isHitBy, isPresent, roundAt, scheduleOf, skirmishState };
