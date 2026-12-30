import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import {
  DAYS_PER_WEEK,
  MONTHS_PER_YEAR,
  WEEKS_PER_YEAR,
} from "@/shared/constants/time.ts";

const DAYS_PER_AVERAGE = 30;
const MONTHS_PER_QUARTER = 3;

const YEAR_PERIODS: Readonly<Record<Cadence, number>> = {
  daily: WEEKS_PER_YEAR * DAYS_PER_WEEK,
  weekly: WEEKS_PER_YEAR,
  monthly: MONTHS_PER_YEAR,
};

interface AverageSpan {
  /** The periods in the average's unit: a week, a month or a quarter. */
  readonly perUnit: number;
  /** The latest periods that the average covers. */
  readonly over: number;
  /** The periods that each point on the line covers. */
  readonly smooth: number;
}

const AVERAGES: Readonly<Record<Cadence, AverageSpan>> = {
  daily: {
    perUnit: DAYS_PER_WEEK,
    over: DAYS_PER_AVERAGE,
    smooth: DAYS_PER_WEEK,
  },
  weekly: { perUnit: WEEKS_PER_YEAR / MONTHS_PER_YEAR, over: 13, smooth: 4 },
  monthly: {
    perUnit: MONTHS_PER_QUARTER,
    over: MONTHS_PER_YEAR,
    smooth: MONTHS_PER_QUARTER,
  },
};

/** The periods that the longest line needs, and the unfinished one. */
const RECENT_PERIODS: number = Math.max(
  ...Object.values(AVERAGES).map(({ over, smooth }) => over + smooth),
);

export { AVERAGES, RECENT_PERIODS, YEAR_PERIODS };
