import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { dayOfMonth, monthOf, weekdayOf } from "@/util/shared/calendar-days.ts";
import { dateMoment } from "@/util/shared/local-date.ts";

const MONTH_AND_YEAR = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// The day, week or month whose first date is start, by name: "Wed, Nov 25",
// "week of Mon, Nov 23" or "November 2026".
function periodName(cadence: Cadence, start: LocalDate): string {
  if (cadence === "monthly") {
    return MONTH_AND_YEAR.format(dateMoment(start));
  }
  const day = `${weekdayOf(start)}, ${monthOf(start)} ${dayOfMonth(start)}`;
  if (cadence === "weekly") {
    return CADENCE_COPY.weekOf(day);
  }
  return day;
}

export { periodName };
