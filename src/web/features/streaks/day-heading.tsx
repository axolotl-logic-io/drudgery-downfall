import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { dayOfMonth, weekdayOf } from "@/web/shared/utils/calendar-days.ts";

/** Marks today from the heading to the last row. */
const DAY_COLUMN = "self-stretch data-[today=true]:bg-period-current";

function DayHeading({
  date,
  isToday,
}: {
  readonly date: LocalDate;
  readonly isToday: boolean;
}): JSX.Element {
  const t = useTranslations();
  return (
    <th
      className={mergeClasses(
        DAY_COLUMN,
        "flex flex-col items-center py-1 text-center text-xs leading-tight font-normal wrap-anywhere text-muted data-[today=true]:font-bold data-[today=true]:text-foreground",
      )}
      data-today={isToday}
      scope="col"
    >
      <span>{isToday ? t("home.today") : weekdayOf(date)}</span>
      <span>{dayOfMonth(date)}</span>
    </th>
  );
}

export { DAY_COLUMN, DayHeading };
