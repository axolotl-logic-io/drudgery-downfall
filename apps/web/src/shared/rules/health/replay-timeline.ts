// Puts everything that happened to a user into one order, and replays it.

import { EVENT_KIND_WEIGHTS } from "@/data/experience.ts";
import type { ActivityFacts, RecordedEvent } from "@/domain/health/health.ts";
import type { LocalDate } from "@/domain/streaks/streaks.ts";
import {
  type Battle,
  endBattle,
  heal,
  joinBattle,
  leaveBattle,
  type Player,
  replayCheckOff,
  replayWords,
  takeDamage,
} from "@/shared/rules/health/battle.ts";
import { midnightDamage } from "@/shared/rules/health/midnight-damage.ts";
import {
  addPeriods,
  localDate,
  periodOf,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";

// What happens at one moment happens in this order: midnight's damage,
// fights ending, fights being joined and left, then the user's work.
const MIDNIGHT = 0;
const ENDING = 1;
const JOINING = 2;
const WORKING = 3;

interface Happening {
  readonly at: Date;
  readonly phase:
    | typeof MIDNIGHT
    | typeof ENDING
    | typeof JOINING
    | typeof WORKING;
  // Orders two happenings of one phase at one moment, when both have it.
  readonly tie?: string;
  readonly replay: () => void;
}

// A player joins a fight before leaving one at the same moment.
const JOIN_TIE = "1";
const LEAVE_TIE = "2";

function byTime(a: Happening, b: Happening): number {
  const order = a.at.getTime() - b.at.getTime() || a.phase - b.phase;
  if (order === 0 && a.tie !== undefined && b.tie !== undefined) {
    return a.tie.localeCompare(b.tie);
  }
  return order;
}

// When an event counts toward a fight. A check-off made after its period
// ended counts at the last moment of that period, just before the
// midnight that ended it.
// Every other event counts when it was made.
function countedAt({
  cadence,
  gainedAt,
  recordedAt,
  timeZone,
}: RecordedEvent): Date {
  if (cadence === undefined) {
    return recordedAt;
  }
  const period = periodOf(localDate(gainedAt, timeZone), cadence);
  const end = startOfDate(addPeriods(period, cadence, 1), timeZone);
  if (recordedAt < end) {
    return recordedAt;
  }
  return new Date(end.getTime() - 1);
}

// Each check-off, and its healing apart when it was made after its period
// ended.
function checkOffsOf(
  player: Player,
  { since, now, events, tasks }: ActivityFacts,
): readonly Happening[] {
  const watched = new Map(tasks.map((task) => [task.key, task]));
  return events.flatMap((event) => {
    const { recordedAt } = event;
    if (event.event !== "checking-off" || recordedAt > now) {
      return [];
    }
    const counted = countedAt(event);
    let at = counted;
    if (counted < since) {
      at = recordedAt;
    }
    const checkOff: Happening = {
      at,
      phase: WORKING,
      tie: event.id,
      replay: () => {
        replayCheckOff(player, event, watched.get(event.taskKey), {
          at,
          counted,
        });
      },
    };
    if (event.cadence === undefined || at >= recordedAt) {
      return [checkOff];
    }
    return [checkOff, healingAt(player, recordedAt)];
  });
}

function healingAt(player: Player, at: Date): Happening {
  return {
    at,
    phase: WORKING,
    replay: (): void => {
      heal(player, at);
    },
  };
}

function writingKey(essay: string, at: Date): string {
  return `${essay} ${at.getTime()}`;
}

// Each save of an essay's words, with the experience of the writing it
// earned. Saves of one essay at one moment share it, so the first takes it.
function wordSavesOf(
  player: Player,
  { events, words }: ActivityFacts,
): readonly Happening[] {
  const writing = new Map<string, number>();
  for (const { event, source, recordedAt } of events) {
    if (event !== "writing") {
      continue;
    }
    const [essay = ""] = source.split(":");
    const key = writingKey(essay, recordedAt);
    writing.set(key, (writing.get(key) ?? 0) + EVENT_KIND_WEIGHTS.writing);
  }
  return words.map((save) => {
    const key = writingKey(save.essay, save.at);
    const experience = writing.get(key) ?? 0;
    writing.delete(key);
    return {
      at: save.at,
      phase: WORKING,
      replay: () => {
        replayWords(player, save, experience);
      },
    };
  });
}

function fightHappenings(
  player: Player,
  battle: Battle,
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly Happening[] {
  const { fight } = battle;
  const { joinedAt, leftAt, reason } = fight;
  const happenings: Happening[] = [];
  const endedAt = fight.fledAt ?? fight.closedAt;
  if (endedAt !== null) {
    happenings.push({
      at: endedAt,
      phase: ENDING,
      replay: () => {
        if (battle.ended === undefined) {
          endBattle(player, battle, "fled", endedAt);
        }
      },
    });
  }
  happenings.push({
    at: joinedAt,
    phase: JOINING,
    tie: JOIN_TIE,
    replay: () => {
      joinBattle(player, battle, joinedAt);
    },
  });
  if (leftAt !== null && reason !== "closed") {
    happenings.push({
      at: leftAt,
      phase: JOINING,
      tie: LEAVE_TIE,
      replay: () => {
        leaveBattle(player, battle, leftAt);
      },
    });
  }
  for (const entry of midnightDamage(fight, facts, words)) {
    happenings.push({
      at: entry.at,
      phase: MIDNIGHT,
      replay: () => {
        takeDamage(player, battle, entry);
      },
    });
  }
  return happenings;
}

// Replays what happened from when health began until now. A player without
// health loses their fights, once all that happened in that phase of the
// moment has counted.
function replayTimeline(
  player: Player,
  battles: readonly Battle[],
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): void {
  const { since, now } = facts;
  const ordered = [
    ...facts.receivedHealing.map((at) => healingAt(player, at)),
    ...checkOffsOf(player, facts),
    ...wordSavesOf(player, facts),
    ...battles.flatMap((battle) =>
      fightHappenings(player, battle, facts, words),
    ),
  ]
    .filter(({ at }) => at >= since && at <= now)
    .sort(byTime);
  for (const [index, { at, phase, replay }] of ordered.entries()) {
    replay();
    const next = ordered[index + 1];
    const isPhaseOver =
      next?.at.getTime() !== at.getTime() || next.phase !== phase;
    if (isPhaseOver && player.health === 0) {
      for (const battle of player.engaged) {
        endBattle(player, battle, "defeated", at);
      }
    }
  }
}

export { replayTimeline };
