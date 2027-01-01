import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { HabitGoal, HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { ReorderHandle } from "@/web/base/reorder-handle.tsx";
import { DropMarker } from "@/web/base/reorderable-item.tsx";
import { ReorderableRow, ReorderableTable } from "@/web/base/reorderable-table.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskActions } from "@/web/features/passages/task-row.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";
import { DAY_COLUMN, DayHeading } from "@/web/features/streaks/day-heading.tsx";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";
import type { Mark } from "@/web/features/streaks/mark.ts";

// On a narrow page, a habit has three lines: its name with its buttons, its aim, and its seven days.
const ROW = "grid grid-cols-streak items-center @max-goal-habits:grid-cols-streak-compact";
const NAME_CELL = "text-start font-normal @max-goal-habits:col-span-full";
const AIM_CELL = "ps-3 text-start";
const DAY_CELL = mergeClasses(DAY_COLUMN, "@max-goal-habits:row-start-3");

/** What people can do with a habit besides counting it. */
interface HabitChanges {
  readonly passage: Passage;
  readonly busy: boolean;
  readonly onSave: TaskRuns["run"];
  readonly onOpen: (dialog: TaskDialogChoice) => void;
}

function HabitRow({
  record,
  goal,
  dates,
  today,
  onMark,
  ...changes
}: Pick<HabitGoal, "goal" | "today"> &
  HabitChanges & {
    readonly record: HabitRecord;
    readonly dates: readonly LocalDate[];
    readonly onMark: (change: Mark, today: LocalDate) => void;
  }): JSX.Element {
  const t = useTranslations();
  const { habit } = record;
  const { id, text, taskNumber } = habit;
  function change(date: LocalDate, done: boolean): void {
    if (taskNumber !== null) {
      onMark({ goalId: goal.id, number: taskNumber, date, done }, today);
    }
  }
  return (
    <ReorderableRow id={id} className={mergeClasses(ROW, "border-t border-line-row")}>
      <th
        className={mergeClasses(
          NAME_CELL,
          "py-2 wrap-anywhere @max-goal-habits:pe-24 @max-goal-habits:pb-1",
        )}
        scope="row"
      >
        <DropMarker id={id} />
        <TextLink
          href={goalPath(goal.id, id)}
          quiet={true}
          className="inline-flex min-h-6 min-w-6 items-center"
        >
          {text}
        </TextLink>
        <span className="block text-xs text-muted">{daysText(t, habit.days)}</span>
      </th>
      {dates.map((date) => (
        <td className={DAY_CELL} data-today={date === today} key={date}>
          <HabitDay
            date={date}
            onMark={(done): void => {
              change(date, done);
            }}
            record={record}
            today={today}
          />
        </td>
      ))}
      <td
        className={mergeClasses(
          AIM_CELL,
          "@max-goal-habits:col-span-full @max-goal-habits:row-start-2 @max-goal-habits:ps-0",
        )}
      >
        <AimCount habit={habit} layout="stack" />
      </td>
      <td className="flex items-center justify-end @max-goal-habits:absolute @max-goal-habits:end-0 @max-goal-habits:top-0">
        <ReorderHandle id={id} text={text} disabled={changes.busy} />
        <TaskActions {...changes} task={habit} />
      </td>
    </ReorderableRow>
  );
}

/** The last seven days of a goal's habits, by the calendar of the goal's owner. */
function GoalHabits({
  goal: { goal, today, habits },
  onMark,
  onMove,
  ...changes
}: HabitChanges &
  Pick<ComponentProps<typeof ReorderableTable>, "onMove"> & {
    readonly goal: HabitGoal;
    readonly onMark: (change: Mark, today: LocalDate) => void;
  }): JSX.Element {
  const t = useTranslations();
  const dates = datesUpTo(today, STREAK_TABLE_DAYS);
  return (
    <ReorderableTable
      label={t("home.habitsOf", { goal: goal.name })}
      onMove={onMove}
      head={
        <tr className={mergeClasses(ROW, "items-end")}>
          <th
            className={mergeClasses(NAME_CELL, "py-1 text-xs text-muted @max-goal-habits:sr-only")}
            scope="col"
          >
            {t("habitWords.task")}
          </th>
          {dates.map((date) => (
            <DayHeading date={date} isToday={date === today} key={date} />
          ))}
          <th
            className={mergeClasses(AIM_CELL, "py-1 text-xs text-muted @max-goal-habits:sr-only")}
            scope="col"
          >
            {t("schedule.aimHeading")}
          </th>
          <td className="@max-goal-habits:hidden" />
        </tr>
      }
    >
      {habits.map((record) => (
        <HabitRow
          {...changes}
          dates={dates}
          goal={goal}
          key={record.habit.id}
          onMark={onMark}
          record={record}
          today={today}
        />
      ))}
    </ReorderableTable>
  );
}

export { GoalHabits };
