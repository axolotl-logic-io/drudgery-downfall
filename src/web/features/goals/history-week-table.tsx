"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type {
  DayTotal,
  GoalHistory,
  HistoryChanges,
} from "@/domain/features/goals/goal-history.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";
import { dayOfMonth, weekdayOf } from "@/web/shared/utils/calendar-days.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

const ROW = "grid grid-cols-week items-center @max-streak-table:grid-cols-streak-compact";
const NAME_CELL =
  "py-2 pe-2 text-start font-normal wrap-anywhere @max-streak-table:col-span-7 @max-streak-table:pb-0";
const DAY_CELL =
  "grid min-h-target place-items-center self-stretch text-sm tabular-nums data-[today=true]:bg-period-current";

interface WeekProps {
  readonly goalId: GoalId;
  readonly today: LocalDate;
  readonly dates: readonly LocalDate[];
  readonly changes: HistoryChanges;
}

function totalOn(days: readonly DayTotal[], date: LocalDate): string {
  const total = Number(days.find((day) => day.date === date)?.total ?? 0);
  return formatCount(total).replace("-", "−");
}

function ItemRow({
  name,
  dates,
  today,
  children,
}: Pick<WeekProps, "dates" | "today"> & {
  readonly name: ReactNode;
  /** What a day shows. Days that haven't come yet show nothing. */
  readonly children: (date: LocalDate) => ReactNode;
}): JSX.Element {
  return (
    <tr className={mergeClasses(ROW, "border-t border-line-row")}>
      <th className={NAME_CELL} scope="row">
        {name}
      </th>
      {dates.map((date) => (
        <td className={DAY_CELL} data-today={date === today} key={date}>
          {date <= today && children(date)}
        </td>
      ))}
    </tr>
  );
}

function ItemName({
  href,
  icon,
  children,
}: {
  readonly href: ReturnType<typeof goalPath>;
  readonly icon: `list-${"habit" | "task" | "essay"}`;
  readonly children: string;
}): JSX.Element {
  return (
    <span className="flex items-start gap-2">
      <Icon name={icon} tone="primary" />
      <TextLink href={href} quiet={true} className="inline-flex min-h-6 min-w-6 items-center">
        {children}
      </TextLink>
    </span>
  );
}

/** What was done on each day of one week, with a row for each item. */
function HistoryWeekTable({
  label,
  goalId,
  today,
  dates,
  habits,
  writing,
  changes,
}: WeekProps &
  Pick<GoalHistory, "habits" | "writing"> & {
    readonly label: string;
  }): JSX.Element {
  const t = useTranslations();
  const week = { dates, today };
  return (
    <div className="@container flex flex-col gap-3">
      <table aria-label={label} className="flex w-full flex-col">
        <thead className="flex flex-col">
          <tr className={mergeClasses(ROW, "items-end text-xs text-muted")}>
            <th className={mergeClasses(NAME_CELL, "py-1 @max-streak-table:sr-only")} scope="col">
              {t("goalHistory.item")}
            </th>
            {dates.map((date) => (
              <th
                className="flex flex-col items-center py-1 leading-tight font-normal data-[today=true]:bg-period-current data-[today=true]:font-bold data-[today=true]:text-foreground"
                data-today={date === today}
                key={date}
                scope="col"
              >
                <span>{weekdayOf(date)}</span>
                <span>{dayOfMonth(date)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="flex flex-col">
          {habits.map((record) => (
            <ItemRow
              {...week}
              key={record.habit.id}
              name={
                <ItemName href={goalPath(goalId, record.habit.id)} icon="list-habit">
                  {record.habit.text}
                </ItemName>
              }
            >
              {(date): JSX.Element => (
                <HabitDay
                  record={record}
                  date={date}
                  today={today}
                  onMark={(done): void => {
                    changes.markHabit(record.habit.id, date, done);
                  }}
                />
              )}
            </ItemRow>
          ))}
          {writing.map(({ passage, days }) => (
            <ItemRow
              {...week}
              key={passage.id}
              name={
                <ItemName href={goalPath(goalId, passage.id)} icon={`list-${passage.type}`}>
                  {passageName(t, passage)}
                </ItemName>
              }
            >
              {(date): JSX.Element => <span className="text-muted">{totalOn(days, date)}</span>}
            </ItemRow>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export { HistoryWeekTable };
