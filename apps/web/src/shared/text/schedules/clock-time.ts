import { MINUTES_PER_HOUR } from "@/shared/constants/time.ts";

const HOUR_DIGITS = 2;
const MINUTE_START = 3;
// A time of day as a time input gives it: 24-hour "HH:MM".
const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

// The minutes after midnight of a CLOCK_TIME.
function clockMinutes(clock: string): number {
  return (
    Number(clock.slice(0, HOUR_DIGITS)) * MINUTES_PER_HOUR +
    Number(clock.slice(MINUTE_START))
  );
}

// The CLOCK_TIME of minutes after midnight, as a time input takes it.
function clockTime(minutes: number): string {
  const hour = Math.floor(minutes / MINUTES_PER_HOUR);
  const minute = minutes % MINUTES_PER_HOUR;
  return `${String(hour).padStart(HOUR_DIGITS, "0")}:${String(minute).padStart(HOUR_DIGITS, "0")}`;
}

export { CLOCK_TIME, clockMinutes, clockTime };
