import type { SkirmishPart } from "@/domain/features/health/health.ts";
import type {
  JoinedSkirmish,
  SkirmishAttack,
  SkirmishState,
} from "@/domain/features/skirmishes/skirmish.ts";
import { type Player, place } from "@/rules/features/health/battle.ts";
import {
  damageOf,
  isHitBy,
  isPresent,
  skirmishState,
} from "@/rules/features/skirmishes/skirmish-state.ts";

/** One skirmish, as the replay of the user's activity goes through it. */
interface SkirmishRun {
  readonly skirmish: JoinedSkirmish;
  readonly state: SkirmishState;
  readonly deaths: Date[];
}

function newSkirmishRun(skirmish: JoinedSkirmish, now: Date): SkirmishRun {
  return { skirmish, state: skirmishState(skirmish, now), deaths: [] };
}

function attacksOn({ skirmish, state }: SkirmishRun): readonly SkirmishAttack[] {
  return state.attacks.filter((attack) => isHitBy(skirmish.stays, attack));
}

function wonAt({ skirmish, state: { result } }: SkirmishRun): Date | undefined {
  const isWinner =
    result?.outcome === "slaying" &&
    !skirmish.isRemoved &&
    isPresent(skirmish.stays, result.endedAt);
  return isWinner ? result.endedAt : undefined;
}

function takeSkirmishAttack(
  player: Player,
  { skirmish: { id, monster }, deaths }: SkirmishRun,
  at: Date,
): void {
  const wasAlive = player.health > 0;
  place(player, {
    kind: "skirmish-attack",
    at,
    skirmishId: id,
    monster,
    health: -monster.skirmish.attack,
    experience: 0,
  });
  if (wasAlive && player.health === 0) {
    deaths.push(at);
  }
}

function winSkirmish(player: Player, { skirmish: { id, monster } }: SkirmishRun, at: Date): void {
  place(player, {
    kind: "skirmish-won",
    at,
    skirmishId: id,
    monster,
    health: 0,
    experience: monster.prize.experience,
  });
}

function ownDamage({ skirmish: { monster, hits } }: SkirmishRun): number {
  return damageOf(
    monster,
    hits.filter(({ isOwn }) => isOwn),
  );
}

function skirmishPart({ skirmish, state }: SkirmishRun, now: Date): SkirmishPart {
  const { id, code, monster, stays } = skirmish;
  return {
    id,
    code,
    monster,
    isFighting: state.result === undefined && isPresent(stays, now),
    nextAttackAt: state.nextAttack.at,
  };
}

export type { SkirmishRun };
export {
  attacksOn,
  newSkirmishRun,
  ownDamage,
  skirmishPart,
  takeSkirmishAttack,
  winSkirmish,
  wonAt,
};
