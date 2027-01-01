import type { Prize } from "@/domain/features/fights/monsters.ts";
import type {
  ActivityFacts,
  MissedDamage,
  NightlyAttack,
  SkirmishEnding,
  SkirmishPart,
  SkirmishWound,
} from "@/domain/features/health/health.ts";
import type {
  JoinedSkirmish,
  OwnStay,
  SkirmishResult,
  SkirmishState,
  StayResult,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { midnightDamage } from "@/rules/features/health/midnight-damage.ts";
import { type Player, place } from "@/rules/features/health/player.ts";
import {
  damageOf,
  isHitBy,
  isPresent,
  scheduleOf,
  skirmishState,
} from "@/rules/features/skirmishes/skirmish-state.ts";

/** One skirmish, as the replay of the user's activity goes through it. */
interface SkirmishRun {
  readonly skirmish: JoinedSkirmish;
  readonly state: SkirmishState;
  readonly deaths: Date[];
  readonly wounds: SkirmishWound[];
  readonly results: Map<OwnStay["id"], StayResult>;
  /** The health that the monster took. */
  health: number;
  /** When the user fell with nobody else in the fight. */
  defeatedAt?: Date;
}

type Attack = MissedDamage | NightlyAttack;

function newSkirmishRun(skirmish: JoinedSkirmish, now: Date): SkirmishRun {
  return {
    skirmish,
    state: skirmishState(skirmish, now),
    deaths: [],
    wounds: [],
    results: new Map(),
    health: 0,
  };
}

/** How the skirmish ended for everyone in it. */
function resultOf({ state, defeatedAt }: SkirmishRun): SkirmishResult | undefined {
  return defeatedAt === undefined ? state.result : { outcome: "defeated", endedAt: defeatedAt };
}

function isCorrespondence({ skirmish: { timer } }: SkirmishRun): boolean {
  return timer === undefined;
}

function liveAttacks({ skirmish: { id, monster, stays }, state }: SkirmishRun) {
  return state.attacks
    .filter((attack) => isHitBy(stays, attack))
    .map(({ at }) => ({
      kind: "skirmish-attack" as const,
      at,
      skirmishId: id,
      monster,
      health: -monster.attack,
      experience: 0,
    }));
}

/** How the skirmish ended for the user, who may have left before the others. */
function stayEnd(run: SkirmishRun, { leftAt }: OwnStay): SkirmishResult | undefined {
  const result = resultOf(run);
  if (leftAt !== null && (result === undefined || leftAt < result.endedAt)) {
    return { outcome: "fled", endedAt: leftAt };
  }
  return result;
}

function midnightAttacks(
  run: SkirmishRun,
  stay: OwnStay,
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly Attack[] {
  const { id: skirmishId, monster } = run.skirmish;
  const until = stayEnd(run, stay)?.endedAt ?? facts.now;
  return midnightDamage({ skirmishId, monster, startedAt: stay.joinedAt, until }, facts, words);
}

function isOwnWin({ skirmish }: SkirmishRun, { outcome, endedAt }: SkirmishResult): boolean {
  return outcome === "slaying" && !skirmish.isRemoved && isPresent(skirmish.stays, endedAt);
}

function wonAt(run: SkirmishRun): Date | undefined {
  const { result } = run.state;
  return result !== undefined && isOwnWin(run, result) ? result.endedAt : undefined;
}

function takeAttack(
  player: Player,
  run: SkirmishRun,
  attack: Attack | ReturnType<typeof liveAttacks>[number],
): void {
  if (run.defeatedAt !== undefined) {
    return;
  }
  const { health } = player;
  place(player, attack);
  const { at } = attack;
  if (health > 0) {
    run.health += attack.health;
    if (isCorrespondence(run)) {
      run.wounds.push({ skirmishId: run.skirmish.id, at, damage: -attack.health });
    }
    if (player.health === 0) {
      run.deaths.push(at);
    }
  }
}

/** The prize for a win. A win that is saved keeps the experience that it gave. */
function winPrize({ skirmish: { monster, stays } }: SkirmishRun): Prize {
  const saved = stays.find(({ result }) => result?.outcome === "slaying")?.result;
  return { ...monster.prize, experience: saved?.experience ?? monster.prize.experience };
}

function winSkirmish(player: Player, run: SkirmishRun, at: Date): void {
  const { id, monster } = run.skirmish;
  place(player, {
    kind: "skirmish-won",
    at,
    skirmishId: id,
    monster,
    health: 0,
    experience: winPrize(run).experience,
  });
}

function isWithin({ joinedAt, leftAt }: OwnStay, at: Date): boolean {
  return joinedAt <= at && (leftAt === null || at <= leftAt);
}

function ownDamage(run: SkirmishRun): number {
  const { hits, stays } = run.skirmish;
  const end = resultOf(run)?.endedAt;
  const saved = stays.filter(({ result }) => result !== null);
  return saved.reduce(
    (sum, { result }) => sum + (result?.damage ?? 0),
    damageOf(
      hits.filter(
        ({ isOwn, at }) =>
          isOwn && (end === undefined || at <= end) && !saved.some((stay) => isWithin(stay, at)),
      ),
    ),
  );
}

/** Works out how a finished stay went, so it can be saved. */
function endStay(player: Player, run: SkirmishRun, stay: OwnStay, end: SkirmishResult): void {
  if (run.results.has(stay.id)) {
    return;
  }
  const { hits, monster } = run.skirmish;
  const { outcome, endedAt } = end;
  const before = [...run.results.values()].reduce((sum, { health }) => sum + health, 0);
  run.results.set(stay.id, {
    outcome,
    endedAt,
    experience: isOwnWin(run, end) ? monster.prize.experience : 0,
    health: run.health - before,
    damage: damageOf(hits.filter(({ isOwn, at }) => isOwn && at <= endedAt && isWithin(stay, at))),
    healthAfter: player.health,
  });
}

/** Ends a correspondence fight when its last fighter has no health left. */
function fall(player: Player, run: SkirmishRun, at: Date): void {
  const { skirmish } = run;
  const stay = skirmish.stays.find((each) => isPresent([each], at));
  if (
    !isCorrespondence(run) ||
    resultOf(run) !== undefined ||
    stay === undefined ||
    stay.result !== null ||
    isPresent(skirmish.companions, at)
  ) {
    return;
  }
  run.defeatedAt = at;
  endStay(player, run, stay, { outcome: "defeated", endedAt: at });
}

function restoreStay(player: Player, run: SkirmishRun, stay: OwnStay, result: StayResult): void {
  run.results.set(stay.id, result);
  run.health += result.health;
  player.health = result.healthAfter;
}

function endingOf(run: SkirmishRun): SkirmishEnding | undefined {
  const { stays, monster } = run.skirmish;
  const stay = stays.at(-1);
  const end = stay && (stay.result ?? stayEnd(run, stay));
  if (end === undefined) {
    return undefined;
  }
  const { outcome, endedAt } = end;
  const prize = isOwnWin(run, end) ? monster.prize.experience : 0;
  return {
    outcome,
    endedAt,
    experience: stay?.result?.experience ?? prize,
    health: run.health,
  };
}

function skirmishPart(run: SkirmishRun, now: Date): SkirmishPart {
  const { skirmish, state } = run;
  const { id, code, monster, stays } = skirmish;
  const isFighting = resultOf(run) === undefined && isPresent(stays, now);
  return {
    id,
    code,
    monster,
    isFighting,
    schedule: scheduleOf(skirmish),
    hitPointsLeft: state.hitPointsLeft,
    nextAttackAt: state.nextAttack?.at,
    result: isFighting ? undefined : endingOf(run),
  };
}

export type { SkirmishRun };
export {
  endStay,
  fall,
  isCorrespondence,
  isWithin,
  liveAttacks,
  midnightAttacks,
  newSkirmishRun,
  ownDamage,
  restoreStay,
  resultOf,
  skirmishPart,
  stayEnd,
  takeAttack,
  winPrize,
  winSkirmish,
  wonAt,
};
