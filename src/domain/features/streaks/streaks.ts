import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { CADENCES } from "@/shared/constants/streaks.ts";

type Cadence = (typeof CADENCES)[number];

type DayMark = "done" | "empty" | "pending" | "unadded";

interface MarkChange {
  readonly number: number;
  readonly date: LocalDate;
  readonly done: boolean;
}

export type { Cadence, DayMark, MarkChange };
