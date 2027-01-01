"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { InboxHabit, InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { streakLength } from "@/rules/features/streaks/streaks.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { GoalLink } from "@/web/features/inbox/goal-link.tsx";
import { SnoozeButton } from "@/web/features/inbox/snooze-button.tsx";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskActions } from "@/web/features/passages/task-row.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";
import { TimeCounter } from "@/web/features/schedules/time-counter.tsx";
import { DAY_COLUMN, DayHeading } from "@/web/features/streaks/day-heading.tsx";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

// On a narrow Menu, a habit has three lines: its name, the earlier days, and then today.
const ROW = "grid grid-cols-menu-table items-center @max-menu-table:grid-cols-menu-table-compact";
const AIM_CELL = "ps-3 text-start @max-menu-table:col-span-2 @max-menu-table:ps-2";
const HEADING = "py-1 text-xs text-muted";

interface HabitHandlers {
  readonly busy: boolean;
  /** Adds a time to one of the last seven days, or takes one back. */
  readonly onMark: (item: InboxHabit, date: LocalDate, done: boolean) => void;
  readonly onSave: (item: InboxHabit, ...change: Parameters<TaskRuns["run"]>) => Promise<boolean>;
  readonly onOpen: (item: InboxHabit, choice: TaskDialogChoice) => void;
  readonly onSnooze: (item: InboxItem) => void;
}

function Streak({ item }: { readonly item: InboxHabit }): JSX.Element {
  const t = useTranslations();
  const { habit, days, today, earlier } = item;
  const streak = streakLength(habit, days, today, earlier);
  return (
    <>
      <span aria-hidden="true" className="hidden text-xs text-muted @max-menu-table:block">
        {t("home.streakColumn")}
      </span>
      <strong>{formatCount(streak)}</strong>
      <span className="block text-xs text-muted">
        {t(`schedule.streakUnit.${habit.cadence}`, { count: streak })}
      </span>
    </>
  );
}

function HabitRow({
  item,
  earlierDates,
  busy,
  onMark,
  onSave,
  onOpen,
  onSnooze,
}: HabitHandlers & {
  readonly item: InboxHabit;
  readonly earlierDates: readonly LocalDate[];
}): JSX.Element {
  const t = useTranslations();
  const { id, goal, habit, passage, today } = item;
  return (
    <tr
      className={mergeClasses(ROW, "relative border-t border-line-row @max-menu-table:pb-2")}
      data-habit-row={id}
    >
      <th
        className="py-2 text-start font-normal wrap-anywhere @max-menu-table:col-span-full @max-menu-table:pe-24"
        scope="row"
      >
        <TextLink
          href={goalPath(goal.id, id)}
          quiet={true}
          className="inline-flex min-h-6 min-w-6 items-center"
        >
          {habit.text}
        </TextLink>
        <span className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
          <GoalLink goal={goal} />
          {daysText(t, habit.days)}
        </span>
      </th>
      {earlierDates.map((date) => (
        <td key={date}>
          <HabitDay
            date={date}
            onMark={(done): void => {
              onMark(item, date, done);
            }}
            record={item}
            today={today}
          />
        </td>
      ))}
      <td
        className={mergeClasses(
          DAY_COLUMN,
          "grid place-items-center @max-menu-table:col-span-3 @max-menu-table:justify-items-start @max-menu-table:data-[today=true]:bg-transparent",
        )}
        data-today={true}
      >
        <TimeCounter
          habit={habit}
          onChange={(done): void => {
            onMark(item, today, done);
          }}
        />
      </td>
      <td className={AIM_CELL}>
        <AimCount habit={habit} layout="stack" />
      </td>
      <td className="text-end tabular-nums @max-menu-table:leading-tight">
        <Streak item={item} />
      </td>
      <td className="flex items-center justify-end ps-2 @max-menu-table:absolute @max-menu-table:end-0 @max-menu-table:top-0">
        <SnoozeButton
          text={habit.text}
          onSnooze={(): void => {
            onSnooze(item);
          }}
        />
        <TaskActions
          task={habit}
          passage={passage}
          busy={busy}
          onSave={(...change): Promise<boolean> => onSave(item, ...change)}
          onOpen={(choice): void => {
            onOpen(item, choice);
          }}
        />
      </td>
    </tr>
  );
}

/** Habits whose goals have the same date today, with their last seven days. */
function HabitTable({
  habits,
  today,
  label,
  ...handlers
}: HabitHandlers & {
  readonly habits: readonly InboxHabit[];
  readonly today: LocalDate;
  readonly label: string;
}): JSX.Element {
  const t = useTranslations();
  const earlierDates = datesUpTo(today, STREAK_TABLE_DAYS).slice(0, -1);
  return (
    <table aria-label={label} className="flex w-full flex-col">
      <thead className="flex flex-col">
        <tr className={mergeClasses(ROW, "items-end")}>
          <th
            className={mergeClasses(HEADING, "text-start @max-menu-table:col-span-full")}
            scope="col"
          >
            {t("passages.kinds.habit")}
          </th>
          {earlierDates.map((date) => (
            <DayHeading className="" date={date} isToday={false} key={date} />
          ))}
          <DayHeading className="@max-menu-table:sr-only" date={today} isToday={true} />
          <th
            className={mergeClasses(HEADING, "ps-3 text-start @max-menu-table:sr-only")}
            scope="col"
          >
            {t("schedule.aimHeading")}
          </th>
          <th className={mergeClasses(HEADING, "text-end @max-menu-table:sr-only")} scope="col">
            {t("home.streakColumn")}
          </th>
          <td className="@max-menu-table:hidden" />
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {habits.map((item) => (
          <HabitRow {...handlers} earlierDates={earlierDates} item={item} key={item.id} />
        ))}
      </tbody>
    </table>
  );
}

export { HabitTable };
