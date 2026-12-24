import { MS_PER_DAY } from "@/constants/shared/time.ts";

// An instant that many days from now, or before now when days is negative.
function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * MS_PER_DAY);
}

export { daysFromNow };
