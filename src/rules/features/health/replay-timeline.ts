import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type { ActivityFacts, RecordedEvent } from "@/domain/features/health/health.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { type Player, place } from "@/rules/features/health/player.ts";
import {
  endStay,
  fall,
  isCorrespondence,
  liveAttacks,
  midnightAttacks,
  restoreStay,
  type SkirmishRun,
  stayEnd,
  takeAttack,
  winSkirmish,
  wonAt,
} from "@/rules/features/health/skirmish-run.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { localDate, startOfDate } from "@/shared/local-date.ts";

const ATTACKING = 0;
const ENDING = 1;
const WORKING = 2;
const SAVED = 3;

interface Happening {
  readonly at: Date;
  readonly phase: typeof ATTACKING | typeof ENDING | typeof WORKING | typeof SAVED;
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

function countedAt({ cadence, gainedAt, recordedAt, timeZone }: RecordedEvent): Date {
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

function checkOffsOf(player: Player, { since, now, events }: ActivityFacts): readonly Happening[] {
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
        place(player, {
          kind: "checking-off",
          at,
          health: 0,
          experience: EVENT_KIND_WEIGHTS["checking-off"],
        });
      },
    };
    return [checkOff];
  });
}

function healingOf(player: Player, { healing }: ActivityFacts): readonly Happening[] {
  return healing.map(({ at, amount }) => ({
    at,
    phase: WORKING,
    replay: () => {
      place(player, { kind: "healing", at, health: amount, experience: 0 });
    },
  }));
}

function writingKey(essay: string, at: Date): string {
  return `${essay} ${at.getTime()}`;
}

function wordSavesOf(
  player: Player,
  { events, words, skirmishes }: ActivityFacts,
): readonly Happening[] {
  const hits = new Set(
    skirmishes.flatMap((skirmish) =>
      skirmish.hits.flatMap(({ at, isOwn }) => (isOwn ? [at.getTime()] : [])),
    ),
  );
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
        if (experience > 0 || hits.has(save.at.getTime())) {
          place(player, { kind: "word-save", at: save.at, health: 0, experience });
        }
      },
    };
  });
}

function correspondenceHappenings(
  player: Player,
  run: SkirmishRun,
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly Happening[] {
  return run.skirmish.stays.flatMap((stay): readonly Happening[] => {
    const { result } = stay;
    if (result !== null) {
      return [
        {
          at: result.endedAt,
          phase: SAVED,
          replay: () => {
            restoreStay(player, run, stay, result);
          },
        },
      ];
    }
    const happenings: Happening[] = midnightAttacks(run, stay, facts, words).map((attack) => ({
      at: attack.at,
      phase: ATTACKING,
      replay: () => {
        takeAttack(player, run, attack);
      },
    }));
    const end = stayEnd(run, stay);
    if (end !== undefined) {
      happenings.push({
        at: end.endedAt,
        phase: end.outcome === "slaying" ? SAVED : ENDING,
        replay: () => {
          endStay(player, run, stay, end);
        },
      });
    }
    return happenings;
  });
}

function skirmishHappenings(
  player: Player,
  run: SkirmishRun,
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly Happening[] {
  const happenings: Happening[] = isCorrespondence(run)
    ? [...correspondenceHappenings(player, run, facts, words)]
    : liveAttacks(run).map((attack) => ({
        at: attack.at,
        phase: ATTACKING,
        replay: () => {
          takeAttack(player, run, attack);
        },
      }));
  const won = wonAt(run);
  if (won !== undefined) {
    happenings.push({
      at: won,
      phase: WORKING,
      replay: () => {
        winSkirmish(player, run, won);
      },
    });
  }
  return happenings;
}

function replayTimeline(
  player: Player,
  skirmishes: readonly SkirmishRun[],
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): void {
  const { since, now } = facts;
  const ordered = [
    ...healingOf(player, facts),
    ...checkOffsOf(player, facts),
    ...wordSavesOf(player, facts),
    ...skirmishes.flatMap((run) => skirmishHappenings(player, run, facts, words)),
  ]
    .filter(({ at }) => at >= since && at <= now)
    .sort(byTime);
  for (const [index, { at, phase, replay }] of ordered.entries()) {
    replay();
    const next = ordered[index + 1];
    const isPhaseOver = next?.at.getTime() !== at.getTime() || next.phase !== phase;
    if (isPhaseOver && player.health === 0) {
      for (const run of skirmishes) {
        fall(player, run, at);
      }
    }
  }
}

export { replayTimeline };
