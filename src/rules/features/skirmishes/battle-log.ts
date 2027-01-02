import type {
  SkirmishAttack,
  SkirmishFacts,
  SkirmishHit,
  SkirmishState,
  Stay,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { damageOf, roundAt } from "@/rules/features/skirmishes/skirmish-state.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import type { BattleLogLine, NamedFighter } from "@/shared/features/skirmishes/skirmish-view.ts";

/** How many of the last lines to send to someone who doesn't have the lines before them. */
const RECENT_LINES = 50;

interface FightersHit extends SkirmishHit {
  readonly by: NamedFighter | undefined;
}

interface UsedPotion
  extends Pick<Extract<BattleLogLine, { kind: "potion" }>, "potion" | "by" | "on" | "restored"> {
  readonly at: Date;
}

interface FightersWound {
  readonly at: Date;
  readonly fighter: NamedFighter;
  readonly damage: number;
}

interface BattleLogFacts {
  readonly skirmish: SkirmishFacts<FightersHit>;
  readonly state: SkirmishState<FightersHit>;
  readonly now: Date;
  readonly stays: readonly (Stay & { readonly fighter: NamedFighter })[];
  readonly potions: readonly UsedPotion[];
  /** Who won't live through the coming attack. */
  readonly doomed: readonly NamedFighter[];
  readonly diedAt: (attack: Pick<SkirmishAttack, "at">) => readonly NamedFighter[];
  /** What the monster of a correspondence fight did to each fighter at midnight. */
  readonly wounds: readonly FightersWound[];
}

/** Puts hits within one minute on one line, so a big group doesn't fill the log. */
function damageLines({
  skirmish: { hits },
  state: { result },
}: BattleLogFacts): readonly BattleLogLine[] {
  const landed = hits.filter(({ at }) => result === undefined || at <= result.endedAt);
  const minutes = Map.groupBy(landed, ({ at }) => Math.floor(at.getTime() / MS_PER_MINUTE));
  return [...minutes.values()].map((together) => ({
    kind: "damage",
    at: Math.max(...together.map(({ at }) => at.getTime())),
    fighters: [
      ...new Map(together.flatMap(({ by }) => (by === undefined ? [] : [[by.id, by]]))).values(),
    ],
    damage: damageOf(together),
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
  if (result === undefined && nextAttack !== undefined && nextAttack.breakStartedAt <= now) {
    lines.push({ kind: "break", at: nextAttack.breakStartedAt.getTime(), doomed });
  }
  return lines;
}

function midnightLines({ wounds, diedAt }: BattleLogFacts): readonly BattleLogLine[] {
  return wounds.map(({ at, fighter, damage }) => ({
    kind: "midnight",
    at: at.getTime(),
    fighter,
    damage,
    died: diedAt({ at }).some(({ id }) => id === fighter.id),
  }));
}

function endLines({ state: { result, lastHit } }: BattleLogFacts): readonly BattleLogLine[] {
  if (result === undefined) {
    return [];
  }
  const at = result.endedAt.getTime();
  switch (result.outcome) {
    case "slaying":
      return [{ kind: "slain", at, by: lastHit?.by }];
    case "defeated":
      return [{ kind: "defeated", at }];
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
    ...midnightLines(facts),
    ...endLines(facts),
  ];
  return lines.toSorted((a, b) => a.at - b.at);
}

/** The lines from a moment on, or the last few if there is no such moment. */
function linesSince(log: readonly BattleLogLine[], since?: number): readonly BattleLogLine[] {
  return since === undefined ? log.slice(-RECENT_LINES) : log.filter(({ at }) => at >= since);
}

/**
 * The moment from which to ask for the lines again when someone has the whole log. Newer lines can
 * still change, such as the damage of one minute. It is the start of a minute, because a line can
 * get a later moment in its minute.
 */
function recentSince(log: readonly BattleLogLine[]): number {
  const first = log.at(-RECENT_LINES);
  return first === undefined ? 0 : Math.floor(first.at / MS_PER_MINUTE) * MS_PER_MINUTE;
}

/**
 * The round of a live fight that a line belongs to. An attack ends its round at the moment when the
 * next one starts, and so does the end of an idle fight, which has no round after its last.
 */
function roundOfLine(line: BattleLogLine, schedule: TimerSchedule, last?: number): number {
  if (line.kind === "attack") {
    return line.round;
  }
  const round = roundAt({ ...schedule, startedAt: new Date(schedule.startMs) }, new Date(line.at));
  return last === undefined ? round : Math.min(round, last);
}

export type { BattleLogFacts, FightersHit };
export { battleLog, linesSince, recentSince, roundOfLine };
