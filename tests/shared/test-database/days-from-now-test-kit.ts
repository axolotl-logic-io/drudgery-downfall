import { MS_PER_DAY } from "@/constants/shared/time.ts";

const MINUTE_MS = 60_000;

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * MS_PER_DAY);
}

/** The database's clock can be a little behind, so "now" may be its future. */
function aMinuteAgo(): Date {
  return new Date(Date.now() - MINUTE_MS);
}

export { aMinuteAgo, daysFromNow };
