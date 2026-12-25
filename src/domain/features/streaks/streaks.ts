import type { CADENCES } from "@/constants/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { TRACKED_TASK_FIELDS } from "@/server/features/streaks/streak-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type Cadence = (typeof CADENCES)[number];

interface TaskHistory {
  readonly today: LocalDate;
  readonly timeZone: string;
  readonly checkOffs: readonly {
    readonly number: number;
    readonly dates: readonly LocalDate[];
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
