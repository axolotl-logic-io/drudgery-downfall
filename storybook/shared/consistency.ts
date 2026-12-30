import { TASK_ID } from "@/domain/features/passages/task.ts";
import type {
  TaskConsistency,
  TaskYear,
} from "@/domain/features/streaks/consistency.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { tasksConsistency } from "@/rules/features/streaks/consistency.ts";
import { LIFE_ID, TASKS, THESIS_ID, TODAY } from "./passages.ts";

const LAST_YEAR = new Date("2025-01-10T12:00:00Z");
const THIS_WEEK = new Date("2026-04-10T12:00:00Z");

interface Sample {
  readonly id: string;
  readonly text: string;
  readonly cadence: Cadence;
  readonly since?: Date;
  /** The check-offs on each weekday, from Monday. */
  readonly weekdays: string;
  /** The latest periods, from the oldest to today's: x for a done one. */
  readonly latest: string;
}

const THESIS: readonly Sample[] = [
  {
    id: "00000000-0000-4000-8000-000000000841",
    text: "Draft 300 words",
    cadence: "daily",
    weekdays: "38 45 44 42 35 21 24",
    latest: "xxxxx..xxxxxx.xxxx..xxx.x..xxx.x.x.xx",
  },
  {
    id: "00000000-0000-4000-8000-000000000842",
    text: "Send weekly progress note",
    cadence: "weekly",
    weekdays: "3 2 0 9 27 1 2",
    latest: "xx.xx.xxxxxxxxxxx",
  },
  {
    id: "00000000-0000-4000-8000-000000000843",
    text: "Back up Zotero library",
    cadence: "monthly",
    weekdays: "1 0 2 1 4 0 1",
    latest: ".xx.xxxxx.xx.",
  },
];

const LIFE: readonly Sample[] = [
  {
    id: "00000000-0000-4000-8000-000000000844",
    text: "Morning walk",
    cadence: "daily",
    weekdays: "35 36 37 35 38 50 49",
    latest: ".xxxxx.xxxxxx.xxx.xxxxxx.xxxxx.xxxxxx",
  },
  {
    id: "00000000-0000-4000-8000-000000000845",
    text: "Practice piano",
    cadence: "daily",
    since: THIS_WEEK,
    weekdays: "0 0 0 0 1 1 0",
    latest: "xx.",
  },
  {
    id: "00000000-0000-4000-8000-000000000846",
    text: "Water the plants",
    cadence: "weekly",
    weekdays: "4 5 13 6 3 14 0",
    latest: "xxxx.xxx.xx.xx.x.",
  },
];

function streaksOf(
  grimoire: StreakGrimoire["grimoire"],
  samples: readonly Sample[],
): StreakGrimoire {
  return {
    grimoire,
    history: { today: TODAY, timeZone: "America/New_York", checkOffs: [] },
    tasks: samples.map(
      ({ id, text, cadence, since = LAST_YEAR, latest }, place) => ({
        id: TASK_ID.parse(id),
        number: place + 1,
        text,
        cadence,
        done: latest.endsWith("x"),
        createdAt: since,
        recurringSince: since,
        passage: TASKS,
      }),
    ),
  };
}

function yearsOf(
  grimoireId: StreakGrimoire["grimoire"]["id"],
  samples: readonly Sample[],
): readonly TaskYear[] {
  return samples.map(({ latest, weekdays }, place) => {
    const recent = [...latest]
      .toReversed()
      .flatMap((mark, age) => (mark === "x" ? [age] : []));
    return {
      grimoireId,
      number: place + 1,
      weekdays: weekdays.split(" ").map(Number),
      recent,
      oldest: recent.at(-1) ?? null,
    };
  });
}

const CONSISTENCY: readonly TaskConsistency[] = tasksConsistency(
  [
    streaksOf({ id: THESIS_ID, name: "Thesis" }, THESIS),
    streaksOf({ id: LIFE_ID, name: "Life" }, LIFE),
  ],
  [...yearsOf(THESIS_ID, THESIS), ...yearsOf(LIFE_ID, LIFE)],
);

export { CONSISTENCY };
