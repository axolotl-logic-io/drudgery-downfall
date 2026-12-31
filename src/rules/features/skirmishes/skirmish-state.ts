import type { Monster } from "@/domain/features/fights/monsters.ts";
import type {
  SkirmishAttack,
  SkirmishFacts,
  SkirmishHit,
  SkirmishResult,
  SkirmishState,
  Stay,
} from "@/domain/features/skirmishes/skirmish.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";

type Rounds = Pick<SkirmishFacts, "startedAt" | "workMinutes" | "breakMinutes">;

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

function damageOf(monster: Monster, hits: readonly SkirmishHit[]): number {
  return hits.reduce((sum, { cadence }) => sum + checkOffDamage(monster, cadence), 0);
}

function slainAt(skirmish: SkirmishFacts, hits: readonly SkirmishHit[]): Date | undefined {
  let left = skirmish.monster.hitPoints;
  return hits.find(({ cadence }) => {
    left -= checkOffDamage(skirmish.monster, cadence);
    return left <= 0;
  })?.at;
}

function idleAt(skirmish: SkirmishFacts, hits: readonly SkirmishHit[]): Date {
  let lastRound = 0;
  for (const { at } of hits) {
    const round = roundAt(skirmish, at);
    if (round > lastRound + IDLE_ROUNDS) {
      break;
    }
    lastRound = round;
  }
  return attackOf(skirmish, lastRound + IDLE_ROUNDS).at;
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
  const idle = idleAt(skirmish, hits);
  if (slain !== undefined && slain < idle) {
    return { outcome: "slaying", endedAt: slain };
  }
  return idle <= now ? { outcome: "idle", endedAt: idle } : undefined;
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
  const attacks: SkirmishAttack[] = [];
  let next = attackOf(skirmish, 1);
  while (next.at <= until) {
    attacks.push(next);
    next = attackOf(skirmish, next.round + 1);
  }
  const landed = hits.filter(({ at }) => at <= until);
  return {
    // An idle skirmish ends as its last round does.
    round: result?.outcome === "idle" ? next.round - 1 : next.round,
    // A task taken back after the monster died doesn't revive it.
    hitPointsLeft:
      result?.outcome === "slaying"
        ? 0
        : Math.max(1, skirmish.monster.hitPoints - damageOf(skirmish.monster, landed)),
    attacks,
    nextAttack: next,
    result,
    lastHit: landed.at(-1),
  };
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

export { canReturn, damageOf, isHitBy, isPresent, roundAt, skirmishState };
