import { MS_PER_DAY } from "@/constants/shared/time.ts";

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * MS_PER_DAY);
}

export { daysFromNow };
