// A relative import: a table reads this file, and drizzle-kit loads tables
// without the @/ alias.
import { MINUTES_PER_DAY } from "../../shared/time.ts";

// A passage's schedule: the weekdays and hours it takes place, and the
// header color it gives while it does. A passage can have several.

const SCHEDULE_COLORS = [0, 1, 2] as const;

const SUNDAY = 0;
const MONDAY = 1;
const TUESDAY = 2;
const WEDNESDAY = 3;
const THURSDAY = 4;
const FRIDAY = 5;
const SATURDAY = 6;
const WEEKDAYS = [MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY] as const;
const EVERY_DAY = [SUNDAY, ...WEEKDAYS, SATURDAY] as const;
const LAST_CLOCK_MINUTE: number = MINUTES_PER_DAY - 1;

export {
  EVERY_DAY,
  FRIDAY,
  LAST_CLOCK_MINUTE,
  MONDAY,
  SATURDAY,
  SCHEDULE_COLORS,
  SUNDAY,
  TUESDAY,
  WEEKDAYS,
};
