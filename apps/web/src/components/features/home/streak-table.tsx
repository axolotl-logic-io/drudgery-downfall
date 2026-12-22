"use client";

import {
  type ComponentProps,
  type JSX,
  useCallback,
  useOptimistic,
} from "react";
import { markTaskPeriodAction } from "@/actions/streaks/streak-actions.ts";
import { PeriodHeading } from "@/components/features/passages/date-heading.tsx";
import { HomeTaskAdd } from "@/components/features/passages/home-task-add.tsx";
import { Button } from "@/components/ui/button.tsx";
import { CheckSquare } from "@/components/ui/check-square.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import { Stack } from "@/components/ui/stack.tsx";
import { TextLink } from "@/components/ui/typography.tsx";
import { CADENCE_COPY } from "@/copy/cadence.ts";
import { formatCount } from "@/copy/count.ts";
import { HOME_COPY } from "@/copy/home.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { StreakGrimoire } from "@/domain/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/streaks/streak-task-passages.ts";
import type {
  Cadence,
  DayMark,
  LocalDate,
  MarkChange,
} from "@/domain/streaks/streaks.ts";
import { useBrowserToday } from "@/hooks/use-browser-today.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/use-grimoire-action.ts";
import { useSettling } from "@/hooks/use-hydrated.ts";
import { usePassageChangeAction } from "@/hooks/use-passage-changes.ts";
import { STREAK_TABLE_PERIODS } from "@/shared/constants/streaks.ts";
import { periodName } from "@/shared/format/calendar-days.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";
import {
  markRows,
  periodOf,
  sharedPeriods,
  streakLengths,
  withMark,
} from "@/shared/rules/streaks/streaks.ts";

// The marks a square can be checked or unchecked on: every period up to the
// quest's current one, before the task was added too.
const CHECKABLE: ReadonlySet<DayMark> = new Set([
  "done",
  "missed",
  "pending",
  "unadded",
]);
const STREAK_MARK_STYLE: Record<
  DayMark,
  ComponentProps<typeof CheckSquare>["mark"]
> = {
  done: "checked",
  missed: "unchecked",
  pending: "pending",
  unadded: "unadded",
  untracked: "untracked",
};

// One task's mark in one period in one quest, checked or unchecked.
interface Mark extends MarkChange {
  readonly questId: GrimoireId;
}

function marked(
  quests: readonly StreakGrimoire[],
  change: Mark,
): readonly StreakGrimoire[] {
  return quests.map((each) => {
    if (each.quest.id !== change.questId) {
      return each;
    }
    return { ...each, ...withMark(each.history, each.tasks, change) };
  });
}

// One task's square in one period, named by its first date. A period up
// to the quest's current one, before the task was added too, is a button
// that checks it, or unchecks it, there and then; a later period only
// shows its mark.
function Square({
  questId,
  number,
  text,
  cadence,
  date,
  mark,
  current,
  onMark,
}: {
  readonly questId: GrimoireId;
  readonly number: number;
  readonly text: string;
  readonly cadence: Cadence;
  readonly date: LocalDate;
  readonly mark: DayMark;
  readonly current: boolean;
  readonly onMark: (change: Mark) => void;
}): JSX.Element {
  const isDone = mark === "done";
  const toggle = useCallback((): void => {
    onMark({ questId, number, date, done: !isDone });
  }, [onMark, questId, number, date, isDone]);
  const period = periodName(cadence, date);
  let square = (
    <CheckSquare mark={STREAK_MARK_STYLE[mark]}>
      <span className="sr-only">{HOME_COPY.period(period, mark)}</span>
    </CheckSquare>
  );
  if (CHECKABLE.has(mark)) {
    square = (
      <Button
        aria-label={HOME_COPY.square(text, period)}
        variant="cell"
        pressed={isDone}
        onClick={toggle}
      >
        <CheckSquare mark={STREAK_MARK_STYLE[mark]}>
          {isDone && <Icon name="check" />}
        </CheckSquare>
      </Button>
    );
  }
  return (
    <td
      className="grid place-items-center self-stretch data-[current=true]:bg-period-current @max-streak-table:row-start-2"
      data-current={current}
    >
      {square}
    </td>
  );
}

const STREAK_ROW =
  "grid grid-cols-streak items-center @max-streak-table:grid-cols-streak-compact";

// One quest's recurring tasks of one cadence under a link to the quest,
// each with its squares and its streak.
function GrimoireRows({
  entry,
  cadence,
  dates,
  onMark,
  continued,
}: {
  readonly continued: boolean;
  readonly entry: StreakGrimoire;
  readonly cadence: Cadence;
  readonly dates: readonly LocalDate[];
  readonly onMark: (change: Mark) => void;
}): JSX.Element {
  const { quest, history, tasks } = entry;
  const lengths = streakLengths(history, tasks);
  const rows = markRows(history, tasks, dates);
  const current = periodOf(history.today, cadence);
  let headingRow = `${STREAK_ROW} pt-2`;
  if (continued) {
    headingRow += " mt-2 border-line border-t";
  }
  return (
    <tbody className="flex flex-col">
      <tr className={headingRow}>
        <th
          className="col-span-full py-1 text-start font-semibold wrap-anywhere"
          colSpan={dates.length + 2}
          scope="rowgroup"
        >
          <TextLink href={grimoirePath(quest.id)}>{quest.name}</TextLink>
        </th>
      </tr>
      {rows.map((row) => {
        const streak = lengths.get(row.number) ?? 0;
        return (
          <tr
            className={mergeClasses(
              STREAK_ROW,
              "border-t border-line/40 nth-2:border-t-0",
            )}
            key={row.number}
          >
            <th
              className="py-2 ps-3 text-start font-normal wrap-anywhere @max-streak-table:col-span-7 @max-streak-table:row-start-1 @max-streak-table:ps-0 @max-streak-table:pt-2 @max-streak-table:pb-0"
              scope="row"
            >
              {row.text}
            </th>
            {row.marks.map((mark, index) => {
              const date = dates[index] ?? "";
              return (
                <Square
                  cadence={cadence}
                  current={date === current}
                  date={date}
                  key={date}
                  mark={mark}
                  number={row.number}
                  onMark={onMark}
                  questId={quest.id}
                  text={row.text}
                />
              );
            })}
            <td className="pe-1 text-end tabular-nums @max-streak-table:col-start-8 @max-streak-table:row-span-2 @max-streak-table:row-start-1">
              <strong>{formatCount(streak)}</strong>
              <span className="sr-only @max-streak-table:not-sr-only @max-streak-table:block @max-streak-table:text-xs @max-streak-table:text-muted">
                {HOME_COPY.streakUnit(streak, cadence)}
              </span>
            </td>
          </tr>
        );
      })}
    </tbody>
  );
}

// The quests' recurring tasks of one cadence over its last seven periods,
// grouped by quest.
function CadenceTable({
  cadence,
  quests,
  today,
  canAdd,
  onMark,
}: {
  readonly cadence: Cadence;
  // Whether the user has a Tasks passage to add a recurring task to.
  readonly canAdd: boolean;
  readonly quests: readonly StreakGrimoire[];
  readonly today: string;
  readonly onMark: (change: Mark) => void;
}): JSX.Element {
  const dates = sharedPeriods(
    quests.map(({ history }) => history.today),
    cadence,
    STREAK_TABLE_PERIODS,
  );
  return (
    <>
      {quests.length === 0 && (
        <p className="py-2 ps-3 text-muted italic">
          {HOME_COPY.noTasks(cadence, canAdd)}
        </p>
      )}
      {quests.length > 0 && (
        <table
          aria-label={CADENCE_COPY.words(cadence).heading}
          className="flex w-full flex-col"
        >
          <thead className="flex flex-col">
            <tr className={STREAK_ROW}>
              <th className="@max-streak-table:sr-only" scope="col">
                <span className="sr-only">{HOME_COPY.taskColumn}</span>
              </th>
              {dates.map((date) => (
                <PeriodHeading
                  cadence={cadence}
                  key={date}
                  start={date}
                  today={today}
                />
              ))}
              <th
                className="self-end py-1 text-end text-xs text-muted"
                scope="col"
              >
                {HOME_COPY.streakColumn}
              </th>
            </tr>
          </thead>
          {quests.map((entry, index) => (
            <GrimoireRows
              continued={index > 0}
              cadence={cadence}
              dates={dates}
              entry={entry}
              key={entry.quest.id}
              onMark={onMark}
            />
          ))}
        </table>
      )}
    </>
  );
}

// Each quest that has recurring tasks of a cadence, with only those tasks.
function grimoiresOf(
  quests: readonly StreakGrimoire[],
  cadence: Cadence,
): readonly StreakGrimoire[] {
  return quests.flatMap((entry) => {
    const tasks = entry.tasks.filter((task) => task.cadence === cadence);
    if (tasks.length === 0) {
      return [];
    }
    return [{ ...entry, tasks }];
  });
}

// The streaks of one cadence's recurring tasks across the user's Active
// grimoires: a grid of the last seven periods, grouped by grimoire, and a
// row for adding a recurring task of that cadence to a chosen Tasks
// passage. Checking a square in its grimoire's current period checks off
// the task. In an earlier period, the square adds or takes back that
// period's check-off. On a phone each task's name stands above its squares.
function StreakTable({
  cadence,
  quests,
  taskPassages,
}: {
  readonly cadence: Cadence;
  readonly quests: readonly StreakGrimoire[];
  readonly taskPassages: StreakTaskPassages;
}): JSX.Element {
  const [shown, showMark] = useOptimistic(quests, marked);
  const today = useBrowserToday();
  // Today, in the browser's time zone, is known once hydrated.
  const settling = useSettling();
  const { start } = useGrimoireAction(markTaskPeriodAction);
  const report = useGrimoireActionNotification();
  const add = usePassageChangeAction();
  const onMark = useCallback(
    (change: Mark): void => {
      start(change, {
        show: () => {
          showMark(change);
        },
        report,
      });
    },
    [report, showMark, start],
  );

  return (
    <Stack gap={1} className="@container" data-settling={settling}>
      <CadenceTable
        cadence={cadence}
        canAdd={taskPassages.choices.length > 0}
        onMark={onMark}
        quests={grimoiresOf(shown, cadence)}
        today={today}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <HomeTaskAdd action={add} passages={taskPassages} cadence={cadence} />
      </div>
    </Stack>
  );
}

export { StreakTable };
