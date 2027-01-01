import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { CADENCES } from "@/shared/constants/streaks.ts";

type Cadence = (typeof CADENCES)[number];

type DayMark = "done" | "missed" | "pending" | "unadded" | "unscheduled";

interface MarkChange {
  readonly number: number;
  readonly date: LocalDate;
  readonly done: boolean;
}

export type { Cadence, DayMark, MarkChange };
