// Times of day in words: "8:00 AM", and an activity's hours, "8:00 PM–12:00 AM".
// Written out here rather than by Intl, whose spacing differs between
// engines, so the server and every browser give the same text.

import { MINUTES_PER_HOUR } from "@/shared/domain/activities/activity-hours.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";

const HOURS_PER_HALF_DAY = 12;
const HALF_DAYS = 2;
const MINUTE_DIGITS = 2;

// A time of day from its minutes after midnight. Midnight, at either end of
// the day, is 12:00 AM.
function clockLabel(minutes: number): string {
  const hour = Math.floor(minutes / MINUTES_PER_HOUR);
  const minute = String(minutes % MINUTES_PER_HOUR).padStart(
    MINUTE_DIGITS,
    "0",
  );
  const half = Math.floor(hour / HOURS_PER_HALF_DAY) % HALF_DAYS;
  const shown = hour % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY;
  return ACTIVITIES_COPY.clock(shown, minute, half === 0);
}

// An activity's hours, from its start to its end.
function hoursLabel(startMinute: number, endMinute: number): string {
  return ACTIVITIES_COPY.hours(clockLabel(startMinute), clockLabel(endMinute));
}

export { clockLabel, hoursLabel };
