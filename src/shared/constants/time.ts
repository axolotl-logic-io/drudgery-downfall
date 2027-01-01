const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;
const WEEKS_PER_YEAR = 52;

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MS_PER_MINUTE: number = MS_PER_SECOND * SECONDS_PER_MINUTE;
const SECONDS_PER_HOUR: number = SECONDS_PER_MINUTE * MINUTES_PER_HOUR;
const SECONDS_PER_DAY: number = SECONDS_PER_HOUR * HOURS_PER_DAY;
const MS_PER_HOUR: number = MS_PER_MINUTE * MINUTES_PER_HOUR;
const MS_PER_DAY: number = MS_PER_HOUR * HOURS_PER_DAY;

/**
 * The first day that someone can record work on. A mistyped year would otherwise
 * add thousands of empty weeks to a goal's history. Messages name this year.
 */
const EARLIEST_DAY = "1970-01-01";

export {
  DAYS_PER_WEEK,
  EARLIEST_DAY,
  MINUTES_PER_HOUR,
  MONTHS_PER_YEAR,
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SECONDS_PER_DAY,
  SECONDS_PER_HOUR,
  SECONDS_PER_MINUTE,
  WEEKS_PER_YEAR,
};
