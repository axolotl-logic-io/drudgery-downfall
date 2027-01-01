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
  className,
}: {
  readonly date: LocalDate;
  readonly isToday: boolean;
  readonly className: string;
}): JSX.Element {
  const t = useTranslations();
  return (
    <th
      className={mergeClasses(
        DAY_COLUMN,
        "flex flex-col items-center py-1 text-xs leading-tight font-normal text-muted data-[today=true]:font-bold data-[today=true]:text-foreground",
        className,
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
