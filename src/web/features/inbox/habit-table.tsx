"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { InboxHabit, InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import { SnoozeButton } from "@/web/features/inbox/snooze-button.tsx";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskActions } from "@/web/features/passages/task-row.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { daysText } from "@/web/features/schedules/schedule-text.ts";
import { DAY_COLUMN, DayHeading } from "@/web/features/streaks/day-heading.tsx";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";

// In narrow Suggestions, a habit has two lines: its name with its buttons, and then its seven days.
const ROW =
  "grid grid-cols-suggestions-table items-center @max-suggestions-table:grid-cols-streak-compact";

interface HabitHandlers {
  readonly busy: boolean;
  /** Adds a time to one of the last seven days, or takes one back. */
  readonly onMark: (item: InboxHabit, date: LocalDate, done: boolean) => void;
  readonly onSave: (item: InboxHabit, ...change: Parameters<TaskRuns["run"]>) => Promise<boolean>;
  readonly onOpen: (item: InboxHabit, choice: TaskDialogChoice) => void;
  readonly onSnooze: (item: InboxItem) => void;
}

function HabitRow({
  item,
  dates,
  busy,
  onMark,
  onSave,
  onOpen,
  onSnooze,
}: HabitHandlers & {
  readonly item: InboxHabit;
  readonly dates: readonly LocalDate[];
}): JSX.Element {
  const t = useTranslations();
  const { id, goal, habit, passage, today } = item;
  return (
    <tr className={mergeClasses(ROW, "relative border-t border-line-row")} data-habit-row={id}>
      <th
        className="py-2 text-start font-normal wrap-anywhere @max-suggestions-table:col-span-full @max-suggestions-table:pe-24 @max-suggestions-table:pb-0"
        scope="row"
      >
        <TextLink
          href={goalPath(goal.id, id)}
          quiet={true}
          className="inline-flex min-h-6 min-w-6 items-center"
        >
          {habit.text}
        </TextLink>
        <span className="block text-xs text-muted">{daysText(t, habit.days)}</span>
      </th>
      {dates.map((date) => (
        <td className={mergeClasses(DAY_COLUMN, "grid")} data-today={date === today} key={date}>
          <HabitDay
            asksFirst={true}
            date={date}
            onMark={(done): void => {
              onMark(item, date, done);
            }}
            record={item}
            today={today}
          />
        </td>
      ))}
      <td className="flex items-center justify-end ps-2 @max-suggestions-table:absolute @max-suggestions-table:end-0 @max-suggestions-table:top-0">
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

/** A goal's habits with their last seven days, by the calendar of the goal's owner. */
function HabitTable({
  goal,
  habits,
  today,
  ...handlers
}: HabitHandlers &
  Pick<InboxHabit, "goal" | "today"> & {
    readonly habits: readonly InboxHabit[];
  }): JSX.Element {
  const t = useTranslations();
  const dates = datesUpTo(today, STREAK_TABLE_DAYS);
  return (
    <table aria-label={t("home.habitsOf", { goal: goal.name })} className="flex w-full flex-col">
      <thead className="flex flex-col">
        <tr className={mergeClasses(ROW, "items-end")}>
          <th className="py-1 font-normal @max-suggestions-table:col-span-full" scope="col">
            <GoalTitle goal={goal} />
          </th>
          {dates.map((date) => (
            <DayHeading date={date} isToday={date === today} key={date} />
          ))}
          <td className="@max-suggestions-table:hidden" />
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {habits.map((item) => (
          <HabitRow {...handlers} dates={dates} item={item} key={item.id} />
        ))}
      </tbody>
    </table>
  );
}

export { HabitTable };
