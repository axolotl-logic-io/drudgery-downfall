"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import {
  dayOfMonth,
  monthOf,
  weekdayOf,
} from "@/client/shared/utils/calendar-days.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { periodOf } from "@/rules/features/streaks/streaks.ts";

const DATE_HEADING =
  "flex flex-col items-center self-stretch py-1 text-muted text-xs leading-tight nth-last-2:bg-period-current data-[today=true]:font-bold data-[today=true]:text-foreground";

function DateHeading({
  date,
  today,
}: {
  readonly date: LocalDate;
  readonly today: LocalDate | undefined;
}): JSX.Element {
  const t = useTranslations();
  const weekday = weekdayOf(date);
  let name = (
    <>
      <span className="@max-streak-table:sr-only">{weekday}</span>
      <span aria-hidden="true" className="hidden @max-streak-table:inline">
        {weekday.slice(0, 1)}
      </span>
    </>
  );
  if (date === today) {
    name = <span>{t("home.today")}</span>;
  }
  return (
    <th className={DATE_HEADING} data-today={date === today} scope="col">
      {name}
      <span>{dayOfMonth(date)}</span>
    </th>
  );
}

function PeriodHeading({
  cadence,
  start,
  today,
}: {
  readonly cadence: Cadence;
  readonly start: LocalDate;
  readonly today: LocalDate | undefined;
}): JSX.Element {
  if (cadence === "daily") {
    return <DateHeading date={start} today={today} />;
  }
  const isCurrentPeriod =
    today !== undefined && periodOf(today, cadence) === start;
  let name = <span>{monthOf(start)}</span>;
  if (cadence === "weekly") {
    name = (
      <>
        <span className="whitespace-nowrap">
          <span className="@max-streak-table:sr-only">{weekdayOf(start)} </span>
          {dayOfMonth(start)}
        </span>
        <span>{monthOf(start)}</span>
      </>
    );
  }
  return (
    <th className={DATE_HEADING} data-today={isCurrentPeriod} scope="col">
      {name}
    </th>
  );
}

export { PeriodHeading };
