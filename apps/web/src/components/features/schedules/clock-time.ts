import { MINUTES_PER_HOUR } from "@/constants/shared/time.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";

const HOURS_PER_HALF_DAY = 12;
const CLOCK_DIGITS = 2;
const MINUTE_START = 3;
// A time of day as a time input gives it: 24-hour "HH:MM".
const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

// The minutes after midnight of a CLOCK_TIME.
function clockMinutes(clock: string): number {
  return (
    Number(clock.slice(0, CLOCK_DIGITS)) * MINUTES_PER_HOUR +
    Number(clock.slice(MINUTE_START))
  );
}

// The CLOCK_TIME of minutes after midnight, as a time input takes it.
function clockTime(minutes: number): string {
  const hour = Math.floor(minutes / MINUTES_PER_HOUR);
  const minute = minutes % MINUTES_PER_HOUR;
  return `${String(hour).padStart(CLOCK_DIGITS, "0")}:${String(minute).padStart(CLOCK_DIGITS, "0")}`;
}

// A time of day in words, from its minutes after midnight: "8:00 AM".
// Written out here rather than by Intl, whose spacing differs between
// engines, so the server and every browser give the same text.
function clockLabel(minutes: number): string {
  const hour = Math.floor(minutes / MINUTES_PER_HOUR);
  const minute = String(minutes % MINUTES_PER_HOUR).padStart(CLOCK_DIGITS, "0");
  const shown = hour % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY;
  return SCHEDULES_COPY.clock(shown, minute, hour < HOURS_PER_HALF_DAY);
}

// A schedule's hours, from its start to its end: "8:00 AM–12:00 PM".
function hoursLabel(startMinute: number, endMinute: number): string {
  return SCHEDULES_COPY.hours(clockLabel(startMinute), clockLabel(endMinute));
}

export { CLOCK_TIME, clockMinutes, clockTime, hoursLabel };
