import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { TRACKED_TASK_FIELDS } from "@/server/features/streaks/streak-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import type { CADENCES } from "@/shared/constants/streaks.ts";

type Cadence = (typeof CADENCES)[number];

interface TaskHistory {
  readonly today: LocalDate;
  readonly timeZone: string;
  readonly checkOffs: readonly {
    readonly number: number;
    /** The starts of the periods done, among the ones the table shows. */
    readonly dates: readonly LocalDate[];
    /** How many periods in a row were done just before the table's first. */
    readonly earlierStreak: number;
  }[];
}

type TrackedTask = Row<typeof TRACKED_TASK_FIELDS>;

type DayMark = "done" | "missed" | "pending" | "unadded" | "untracked";

interface MarkRow {
  readonly number: number;
  readonly text: string;
  readonly marks: readonly DayMark[];
}

interface MarkChange {
  readonly number: number;
  readonly date: LocalDate;
  readonly done: boolean;
}

export type { Cadence, DayMark, MarkChange, MarkRow, TaskHistory, TrackedTask };
