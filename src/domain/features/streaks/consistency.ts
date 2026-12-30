import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

/** A recurring task's last year, counted by the database. */
interface TaskYear {
  readonly grimoireId: GrimoireId;
  readonly number: number;
  /** How many check-offs were made on each weekday, from Monday. */
  readonly weekdays: readonly number[];
  /** How many periods ago each of the latest done periods was. */
  readonly recent: readonly number[];
  /** How many periods ago the year's first done period was. */
  readonly oldest: number | null;
}

interface WeekdayShare {
  readonly done: number;
  readonly of: number;
}

interface TaskConsistency {
  readonly grimoire: StreakGrimoire["grimoire"];
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly weekdays: readonly WeekdayShare[];
  /** How often the task is done, or undefined until it has enough periods. */
  readonly average: number | undefined;
  /** The rolling average's points, from 0 for never to 1 for every time. */
  readonly line: readonly number[];
  /** The line's end minus its start, in the average's unit. */
  readonly change: number | undefined;
}

export type { TaskConsistency, TaskYear, WeekdayShare };
