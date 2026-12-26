import {
  dayOfMonth,
  monthOf,
  weekdayOf,
} from "@/client/shared/utils/calendar-days.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { Translate } from "@/i18n/translate.ts";
import { dateMoment } from "@/shared/local-date.ts";

const MONTH_AND_YEAR = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function periodName(t: Translate, cadence: Cadence, start: LocalDate): string {
  if (cadence === "monthly") {
    return MONTH_AND_YEAR.format(dateMoment(start));
  }
  const day = `${weekdayOf(start)}, ${monthOf(start)} ${dayOfMonth(start)}`;
  if (cadence === "weekly") {
    return t("cadence.weekOf", { monday: day });
  }
  return day;
}

export { periodName };
