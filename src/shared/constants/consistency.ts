import { DAYS_PER_WEEK, MONTHS_PER_YEAR, WEEKS_PER_YEAR } from "@/shared/constants/time.ts";

const DAYS_PER_YEAR = 365;
const DAYS_PER_MONTH = 30;
const DAYS_PER_QUARTER = 91;

/** The days that the weekday circles cover: 52 of each weekday. */
const YEAR_DAYS: number = WEEKS_PER_YEAR * DAYS_PER_WEEK;

/** The days after it was done that a task stays in the Consistency Monitor. */
const DONE_TASK_DAYS = 7;

interface AverageSpan {
  /** The days in the average's unit. */
  readonly perUnit: number;
  /** The latest days that the average covers. */
  readonly over: number;
  /** The days that each point on the line covers. */
  readonly smooth: number;
}

const AVERAGES = {
  day: { perUnit: 1, over: DAYS_PER_MONTH, smooth: DAYS_PER_WEEK },
  week: { perUnit: DAYS_PER_WEEK, over: DAYS_PER_MONTH, smooth: DAYS_PER_WEEK },
  month: {
    perUnit: DAYS_PER_YEAR / MONTHS_PER_YEAR,
    over: DAYS_PER_QUARTER,
    smooth: DAYS_PER_MONTH,
  },
} as const satisfies Record<string, AverageSpan>;

export { AVERAGES, DAYS_PER_MONTH, DONE_TASK_DAYS, YEAR_DAYS };
