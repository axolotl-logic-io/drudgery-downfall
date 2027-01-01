"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId, useState } from "react";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { fromMillionths, millionths } from "@/shared/features/tallies/millionths.ts";
import { addDays } from "@/shared/local-date.ts";
import { Button } from "@/web/base/button.tsx";
import { Card, CardBody, CardHeader } from "@/web/base/card.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading } from "@/web/base/typography.tsx";
import type { HabitDays } from "@/web/features/streaks/use-habit-days.ts";
import { formatTally } from "@/web/features/tallies/amount.ts";
import { dayName, dayOfMonth, monthAndYear, weekdayOf } from "@/web/shared/utils/calendar-days.ts";

interface CalendarDay {
  readonly date: LocalDate;
  readonly times: number;
  /** What a tally counted that day. */
  readonly total?: string | undefined;
}

/** The days that the calendar shows for a month: its own, from the Monday before it. */
function monthDays(month: LocalDate): readonly LocalDate[] {
  const next = addPeriods(month, "monthly", 1);
  const days: LocalDate[] = [];
  for (let date = periodOf(month, "weekly"); date < next; date = addDays(date, 1)) {
    days.push(date);
  }
  return days;
}

function monthTotal(days: readonly CalendarDay[]): string {
  return fromMillionths(days.reduce((sum, { total = "0" }) => sum + millionths(total), 0n));
}

function DayCell({
  day: { date, times, total },
  isToday,
  column,
  isSelected,
  onSelect,
}: {
  readonly day: CalendarDay;
  readonly isToday: boolean;
  /** Where the month's first day starts in its week. */
  readonly column: number | undefined;
  readonly isSelected: boolean;
  /** Present on a day that someone can still change. */
  readonly onSelect: (() => void) | undefined;
}): JSX.Element {
  const t = useTranslations();
  const isDone = times > 0 || total !== undefined;
  const day = dayName(date);
  let extra: string | undefined;
  if (total !== undefined) {
    extra = formatTally(total);
  } else if (times > 1) {
    extra = t("itemPage.timesMark", { count: times });
  }
  const content = (
    <>
      <span aria-hidden="true">{dayOfMonth(date)}</span>
      {extra !== undefined && (
        <span aria-hidden="true" className="max-w-full truncate px-0.5 text-xs font-semibold">
          {extra}
        </span>
      )}
      <span className="sr-only">
        {total === undefined
          ? t("itemPage.dayTimes", { day, count: times })
          : t("itemPage.dayTotal", { day, total: formatTally(total) })}
      </span>
    </>
  );
  const look = mergeClasses(
    "grid min-h-10 w-full min-w-0 content-center justify-items-center rounded-control border border-line-soft text-sm leading-tight tabular-nums",
    isDone && "border-primary bg-primary text-on-primary",
    isToday && "outline-2 outline-offset-1 outline-primary",
    isSelected && "ring-2 ring-foreground",
  );
  return (
    <li
      style={{ gridColumnStart: column }}
      className="grid min-w-0"
      aria-current={isToday ? "date" : undefined}
    >
      {onSelect === undefined ? (
        <span className={look}>{content}</span>
      ) : (
        <Button variant="cell" className={look} pressed={isSelected} onClick={onSelect}>
          {content}
        </Button>
      )}
    </li>
  );
}

/** Changes the day that someone selected in the calendar. */
function DayChange({
  day: { date, times },
  days: { mark, busy },
}: {
  readonly day: CalendarDay;
  readonly days: HabitDays;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm" aria-live="polite">
        {t("itemPage.dayTimes", { day: dayName(date), count: times })}
      </span>
      <span className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon="minus"
          busy={busy}
          disabled={times === 0}
          onClick={(): void => {
            mark(date, false);
          }}
        >
          {t("itemPage.takeTime")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          busy={busy}
          onClick={(): void => {
            mark(date, true);
          }}
        >
          {t("itemPage.addTime")}
        </Button>
      </span>
    </div>
  );
}

function ItemCalendar({
  history: { checkOffs, totals },
  isTally,
  today,
  days: habitDays,
}: {
  readonly history: ItemHistory;
  readonly isTally: boolean;
  readonly today: LocalDate;
  /** Lets someone change the last seven days of a habit. */
  readonly days?: HabitDays;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const [selected, setSelected] = useState<LocalDate | undefined>();
  const newest = periodOf(today, "monthly");
  const [month, setMonth] = useState<LocalDate>(newest);
  const first = isTally ? totals[0]?.date : checkOffs[0]?.date;
  const oldest = first === undefined ? newest : periodOf(first, "monthly");
  const timesOn = new Map(checkOffs.map(({ date, times }) => [date, times]));
  const totalOn = new Map(totals.map(({ date, total }) => [date, total]));
  const shown = monthDays(month);
  const days = shown
    .filter((date) => date >= month)
    .map(
      (date): CalendarDay => ({
        date,
        times: isTally ? 0 : (timesOn.get(date) ?? 0),
        total: isTally ? totalOn.get(date) : undefined,
      }),
    );
  const firstOpen = addDays(today, 1 - STREAK_TABLE_DAYS);
  const selectedDay = days.find(({ date }) => date === selected);
  let sum = "";
  if (isTally) {
    sum = t("itemPage.monthTotal", { total: formatTally(monthTotal(days)) });
  } else {
    sum = t("itemPage.times", { count: days.reduce((all, { times }) => all + times, 0) });
  }
  return (
    <Card aria-labelledby={headingId} className="w-full">
      <CardHeader className="justify-between">
        <Button
          variant="icon"
          icon="chevron-left"
          label={t("itemPage.previousMonth")}
          disabled={month <= oldest}
          onClick={(): void => {
            setMonth(addPeriods(month, "monthly", -1));
          }}
        />
        <span aria-live="polite" className="text-center">
          <Heading id={headingId} size="part">
            {monthAndYear(month)}
          </Heading>
          <span className="text-sm text-muted">{sum}</span>
        </span>
        <Button
          variant="icon"
          icon="chevron-right"
          label={t("itemPage.nextMonth")}
          disabled={month >= newest}
          onClick={(): void => {
            setMonth(addPeriods(month, "monthly", 1));
          }}
        />
      </CardHeader>
      <CardBody>
        <div
          aria-hidden="true"
          className="grid grid-cols-7 gap-1 pb-1 text-center text-xs text-muted"
        >
          {shown.slice(0, DAYS_PER_WEEK).map((date) => (
            <span key={date}>{weekdayOf(date)}</span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {days.map((day, index) => (
            <DayCell
              key={day.date}
              day={day}
              isToday={day.date === today}
              column={index === 0 ? shown.length - days.length + 1 : undefined}
              isSelected={day === selectedDay}
              onSelect={
                habitDays !== undefined && day.date >= firstOpen && day.date <= today
                  ? (): void => {
                      setSelected(day.date === selected ? undefined : day.date);
                    }
                  : undefined
              }
            />
          ))}
        </ol>
        {habitDays !== undefined && (
          <div className="mt-3 border-t border-line-row pt-3">
            {selectedDay === undefined ? (
              <p className="text-sm text-muted">{t("itemPage.selectDay")}</p>
            ) : (
              <DayChange day={selectedDay} days={habitDays} />
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export { ItemCalendar };
