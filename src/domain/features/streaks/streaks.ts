import type { CADENCES } from "@/constants/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { TRACKED_TASK_FIELDS } from "@/server/features/streaks/streak-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type Cadence = (typeof CADENCES)[number];

// A grimoire's check-off history: today's date and the time zone it is in, and,
// for each task number, the dates someone checked it off, up to HISTORY_DAYS
// back.
interface TaskHistory {
  readonly today: LocalDate;
  readonly timeZone: string;
  readonly checkOffs: readonly {
    readonly number: number;
    readonly dates: readonly LocalDate[];
  }[];
}

// A recurring task as it is now: how often it repeats, whether it is
// checked off in its current period, and when it was added and first repeated,
// before whose periods it has none.
type TrackedTask = Row<typeof TRACKED_TASK_FIELDS>;

// What a grid cell says about a recurring task in a period: done, not done, not
// done yet in the current period, not done in a period before the task was
// added or repeated, or after the grimoire's current period.
type DayMark = "done" | "missed" | "pending" | "unadded" | "untracked";

// A recurring task's mark in each of a run of periods.
interface MarkRow {
  readonly number: number;
  readonly text: string;
  readonly marks: readonly DayMark[];
}

// One task's mark in the period that holds a date, checked or unchecked.
interface MarkChange {
  readonly number: number;
  readonly date: LocalDate;
  readonly done: boolean;
}

export type { Cadence, DayMark, MarkChange, MarkRow, TaskHistory, TrackedTask };
