import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { HabitGoal, HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { timesFrom } from "@/rules/features/schedules/schedule.ts";
import { dayMark, streakLength } from "@/rules/features/streaks/streaks.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";
import { HabitSquare } from "@/web/features/streaks/habit-square.tsx";
import type { Mark } from "@/web/features/streaks/mark.ts";
import { dayOfMonth, weekdayOf } from "@/web/shared/utils/calendar-days.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

const ROW = "grid grid-cols-streak items-center @max-streak-table:grid-cols-streak-compact";
const NAME_CELL = "text-start @max-streak-table:col-span-4 @max-streak-table:row-start-1";
const AIM_CELL =
  "ps-3 text-start @max-streak-table:col-span-2 @max-streak-table:col-start-5 @max-streak-table:row-start-1 @max-streak-table:ps-1";
const STREAK_CELL = "text-end @max-streak-table:col-start-7 @max-streak-table:row-start-1";
const DAY_CELL = "self-stretch data-[today=true]:bg-period-current @max-streak-table:row-start-2";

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
        DAY_CELL,
        "flex flex-col items-center py-1 text-xs leading-tight font-normal text-muted data-[today=true]:font-bold data-[today=true]:text-foreground",
      )}
      data-today={isToday}
      scope="col"
    >
      <span>{isToday ? t("home.today") : weekdayOf(date)}</span>
      <span>{dayOfMonth(date)}</span>
    </th>
  );
}

function HabitRow({
  record,
  goal,
  dates,
  today,
  onMark,
}: Pick<HabitGoal, "goal" | "today"> & {
  readonly record: HabitRecord;
  readonly dates: readonly LocalDate[];
  readonly onMark: (change: Mark, today: LocalDate) => void;
}): JSX.Element {
  const t = useTranslations();
  const { habit, days, earlier } = record;
  const { id, text, taskNumber, cadence } = habit;
  const streak = streakLength(habit, days, today, earlier);
  function add(date: LocalDate): void {
    if (taskNumber !== null) {
      onMark({ goalId: goal.id, number: taskNumber, date, done: true }, today);
    }
  }
  return (
    <tr className={mergeClasses(ROW, "border-t border-line-row")}>
      <th className={mergeClasses(NAME_CELL, "py-2 font-normal wrap-anywhere")} scope="row">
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
          <HabitSquare
            date={date}
            mark={dayMark(record, date, today)}
            onAdd={add}
            text={text}
            times={timesFrom(days, date)}
          />
        </td>
      ))}
      <td className={AIM_CELL}>
        <AimCount habit={habit} layout="stack" />
      </td>
      <td className={mergeClasses(STREAK_CELL, "tabular-nums")}>
        <strong>{formatCount(streak)}</strong>
        <span className="block text-xs text-muted">
          {t(`schedule.streakUnit.${cadence}`, { count: streak })}
        </span>
      </td>
    </tr>
  );
}

/** The last seven days of a goal's habits, by the calendar of the goal's owner. */
function GoalHabits({
  goal: { goal, today, habits },
  heading,
  onMark,
}: {
  readonly goal: HabitGoal;
  /** What stands above the names. The goal's own page already has its name. */
  readonly heading?: ReactNode;
  readonly onMark: (change: Mark, today: LocalDate) => void;
}): JSX.Element {
  const t = useTranslations();
  const dates = datesUpTo(today, STREAK_TABLE_DAYS);
  return (
    <table aria-label={t("home.habitsOf", { goal: goal.name })} className="flex w-full flex-col">
      <thead className="flex flex-col">
        <tr className={mergeClasses(ROW, "items-end")}>
          <th className={mergeClasses(NAME_CELL, "py-1 font-normal")} scope="col">
            {heading ?? <GoalTitle goal={goal} />}
          </th>
          {dates.map((date) => (
            <DayHeading date={date} isToday={date === today} key={date} />
          ))}
          <th className={mergeClasses(AIM_CELL, "py-1 text-xs text-muted")} scope="col">
            {t("schedule.aimHeading")}
          </th>
          <th className={mergeClasses(STREAK_CELL, "py-1 text-xs text-muted")} scope="col">
            {t("home.streakColumn")}
          </th>
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {habits.map((record) => (
          <HabitRow
            dates={dates}
            goal={goal}
            key={record.habit.id}
            onMark={onMark}
            record={record}
            today={today}
          />
        ))}
      </tbody>
    </table>
  );
}

export { GoalHabits };
