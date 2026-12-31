import type {
  SkirmishAttack,
  SkirmishFacts,
  SkirmishHit,
  SkirmishState,
  Stay,
} from "@/domain/features/skirmishes/skirmish.ts";
import { damageOf } from "@/rules/features/skirmishes/skirmish-state.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import type { BattleLogLine, NamedFighter } from "@/shared/features/skirmishes/skirmish-view.ts";

const LOG_LINES = 50;

interface FightersHit extends SkirmishHit {
  readonly by: NamedFighter | undefined;
}

interface UsedPotion
  extends Pick<Extract<BattleLogLine, { kind: "potion" }>, "potion" | "by" | "on" | "restored"> {
  readonly at: Date;
}

interface BattleLogFacts {
  readonly skirmish: SkirmishFacts<FightersHit>;
  readonly state: SkirmishState<FightersHit>;
  readonly now: Date;
  readonly stays: readonly (Stay & { readonly fighter: NamedFighter })[];
  readonly potions: readonly UsedPotion[];
  /** Who won't live through the coming attack. */
  readonly doomed: readonly NamedFighter[];
  readonly diedAt: (attack: SkirmishAttack) => readonly NamedFighter[];
}

/** Puts hits within one minute on one line, so a big group doesn't fill the log. */
function damageLines({ skirmish: { monster, hits } }: BattleLogFacts): readonly BattleLogLine[] {
  const minutes = Map.groupBy(hits, ({ at }) => Math.floor(at.getTime() / MS_PER_MINUTE));
  return [...minutes.values()].map((together) => ({
    kind: "damage",
    at: Math.max(...together.map(({ at }) => at.getTime())),
    fighters: [
      ...new Map(together.flatMap(({ by }) => (by === undefined ? [] : [[by.id, by]]))).values(),
    ],
    damage: damageOf(monster, together),
  }));
}

function stayLines({ skirmish: { startedAt }, stays }: BattleLogFacts): readonly BattleLogLine[] {
  return stays.flatMap(({ fighter, joinedAt, leftAt }) => {
    const lines: BattleLogLine[] = [];
    if (joinedAt > startedAt) {
      lines.push({ kind: "joined", at: joinedAt.getTime(), fighter });
    }
    if (leftAt !== null) {
      lines.push({ kind: "left", at: leftAt.getTime(), fighter });
    }
    return lines;
  });
}

function breakLines({ state, now, doomed, diedAt }: BattleLogFacts): readonly BattleLogLine[] {
  const lines: BattleLogLine[] = state.attacks.map((attack) => ({
    kind: "attack",
    at: attack.at.getTime(),
    round: attack.round,
    died: diedAt(attack),
  }));
  const { result, nextAttack } = state;
  if (result === undefined && nextAttack.breakStartedAt <= now) {
    lines.push({ kind: "break", at: nextAttack.breakStartedAt.getTime(), doomed });
  }
  return lines;
}

function endLines({ state: { result, lastHit } }: BattleLogFacts): readonly BattleLogLine[] {
  if (result === undefined) {
    return [];
  }
  const at = result.endedAt.getTime();
  switch (result.outcome) {
    case "slaying":
      return [{ kind: "slain", at, by: lastHit?.by }];
    case "idle":
      return [{ kind: "idle", at }];
    case "fled":
      return [{ kind: "host-fled", at }];
    default:
      return result.outcome satisfies never;
  }
}

/** Tells the skirmish so far, oldest line first. */
function battleLog(facts: BattleLogFacts): readonly BattleLogLine[] {
  const lines: BattleLogLine[] = [
    { kind: "began", at: facts.skirmish.startedAt.getTime() },
    ...stayLines(facts),
    ...damageLines(facts),
    ...facts.potions.map(
      ({ at, ...potion }): BattleLogLine => ({ kind: "potion", at: at.getTime(), ...potion }),
    ),
    ...breakLines(facts),
    ...endLines(facts),
  ];
  return lines.toSorted((a, b) => a.at - b.at).slice(-LOG_LINES);
}

export type { BattleLogFacts, FightersHit };
export { battleLog };
