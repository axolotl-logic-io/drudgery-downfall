// Puts everything that happened to a user into one order, and replays it.

import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type {
  ActivityFacts,
  RecordedEvent,
} from "@/domain/features/health/health.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  type Battle,
  endBattle,
  heal,
  type Player,
  replayCheckOff,
  replayWords,
  startBattle,
  takeDamage,
} from "@/rules/features/health/battle.ts";
import { midnightDamage } from "@/rules/features/health/midnight-damage.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { localDate, startOfDate } from "@/util/shared/local-date.ts";

// What happens at one moment happens in this order: midnight's damage,
// fights ending, fights starting, the user's work, then the saved ends of
// fights. A saved end sets the health it left, so any healing that came after
// it within the same millisecond is lost.
const MIDNIGHT = 0;
const ENDING = 1;
const STARTING = 2;
const WORKING = 3;
const SAVED = 4;

interface Happening {
  readonly at: Date;
  readonly phase:
    | typeof MIDNIGHT
    | typeof ENDING
    | typeof STARTING
    | typeof WORKING
    | typeof SAVED;
  // Orders two happenings of one phase at one moment, when both have it.
  readonly tie?: string;
  readonly replay: () => void;
}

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
    const at = counted < since ? recordedAt : counted;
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
  for (const { essay, recordedAt } of events) {
    if (essay === undefined) {
      continue;
    }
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

// A fight whose result is saved ends as saved, whatever its facts say now.
function fightHappenings(
  player: Player,
  battle: Battle,
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly Happening[] {
  const { fight } = battle;
  const { startedAt, result } = fight;
  const happenings: Happening[] = [];
  const endedAt = fight.fledAt ?? fight.closedAt;
  if (endedAt !== null && result === null) {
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
    at: startedAt,
    phase: STARTING,
    replay: () => {
      startBattle(player, battle, startedAt);
    },
  });
  if (result !== null) {
    const { outcome, healthAfter, healing } = result;
    happenings.push({
      at: result.endedAt,
      phase: SAVED,
      replay: () => {
        endBattle(player, battle, outcome, result.endedAt);
        Object.assign(player, { health: healthAfter, healing });
      },
    });
    return happenings;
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
        if (battle.fight.result === null) {
          endBattle(player, battle, "defeated", at);
        }
      }
    }
  }
}

export { replayTimeline };
