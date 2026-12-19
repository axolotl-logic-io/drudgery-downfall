"use client";

import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  useCallback,
  useId,
  useOptimistic,
} from "react";
import { markTaskPeriodAction } from "@/actions/streaks/streak-actions.ts";
import { PeriodHeading } from "@/client/features/passages/date-heading.tsx";
import { HomeSpellAdd } from "@/client/features/passages/home-spell-add.tsx";
import { usePassageChangeAction } from "@/client/features/passages/passage-changes.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { useBrowserToday } from "@/client/shared/use-browser-today.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/shared/use-grimoire-action.ts";
import { useSettling } from "@/client/shared/use-hydrated.ts";
import type { StreakGrimoire } from "@/shared/contracts/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import {
  CADENCES,
  type Cadence,
  type DayMark,
  type LocalDate,
  type MarkChange,
  markRows,
  periodOf,
  STREAK_TABLE_PERIODS,
  sharedPeriods,
  streakLengths,
  withMark,
} from "@/shared/domain/streaks/streaks.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { periodName } from "@/shared/presentation/dates/calendar-days.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { STREAKS_ID } from "@/shared/presentation/home/streaks-id.ts";
import { SectionRule } from "@/shared/presentation/section-rule.tsx";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { CheckSquare } from "@/shared/presentation/ui/check-square.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { Heading, TextLink } from "@/shared/presentation/ui/typography.tsx";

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
  const done = mark === "done";
  const toggle = useCallback((): void => {
    onMark({ questId, number, date, done: !done });
  }, [onMark, questId, number, date, done]);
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
        pressed={done}
        className="focus-visible:-outline-offset-(--focus-offset)"
        onClick={toggle}
      >
        <CheckSquare mark={STREAK_MARK_STYLE[mark]}>
          {done && <Icon name="check" />}
        </CheckSquare>
      </Button>
    );
  }
  return (
    <td
      className="@max-streak-table:row-start-2 grid place-items-center self-stretch data-[current=true]:bg-period-current"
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
          className="wrap-anywhere col-span-full py-1 text-start font-semibold"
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
            className={`${STREAK_ROW} border-line/40 border-t nth-2:border-t-0`}
            key={row.number}
          >
            <th
              className="wrap-anywhere @max-streak-table:col-span-7 @max-streak-table:row-start-1 py-2 @max-streak-table:ps-0 ps-3 @max-streak-table:pt-2 @max-streak-table:pb-0 text-start font-normal"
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
            <td className="@max-streak-table:col-start-8 @max-streak-table:row-span-2 @max-streak-table:row-start-1 pe-1 text-end tabular-nums">
              <strong>{formatCount(streak)}</strong>
              <span className="sr-only @max-streak-table:not-sr-only @max-streak-table:block @max-streak-table:text-muted @max-streak-table:text-xs">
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
// grouped by quest, under the cadence's heading.
function CadenceTable({
  cadence,
  quests,
  today,
  children,
  onMark,
}: {
  readonly cadence: Cadence;
  readonly quests: readonly StreakGrimoire[];
  readonly today: string;
  readonly children: ReactNode;
  readonly onMark: (change: Mark) => void;
}): JSX.Element {
  const headingId = useId();
  const { heading, starts } = CADENCE_COPY.words(cadence);
  const dates = sharedPeriods(
    quests.map(({ history }) => history.today),
    cadence,
    STREAK_TABLE_PERIODS,
  );
  return (
    <Card
      aria-labelledby={headingId}
      className="@container flex flex-col gap-1"
    >
      <header className="flex flex-wrap items-baseline gap-x-2">
        <Heading id={headingId}>{heading}</Heading>
        <p className="text-muted text-sm">{starts}</p>
      </header>
      {quests.length === 0 && (
        <p className="py-2 ps-3 text-muted italic">
          {HOME_COPY.noTasks(cadence)}
        </p>
      )}
      {quests.length > 0 && (
        <table aria-labelledby={headingId} className="flex w-full flex-col">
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
                className="self-end py-1 text-end text-muted text-xs"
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
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {children}
      </div>
    </Card>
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

// Recurring task streaks across the user's Active grimoires. Each cadence has
// a grid of the last seven periods, grouped by grimoire, and a row for
// adding a recurring task of that cadence to a chosen Tasks passage.
// Checking a square in its grimoire's current period checks off the task.
// In an earlier period, the square adds or takes back that period's
// check-off. On a phone each task's name stands above its squares.
function StreakTable({
  quests,
  taskPassages,
}: {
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
    <div
      className="@container flex flex-col gap-3"
      data-settling={settling}
      id={STREAKS_ID}
    >
      {CADENCES.flatMap((cadence, index) => {
        const table = (
          <CadenceTable
            cadence={cadence}
            key={cadence}
            onMark={onMark}
            quests={grimoiresOf(shown, cadence)}
            today={today}
          >
            <HomeSpellAdd
              action={add}
              destination={{ passages: taskPassages, cadence }}
            />
          </CadenceTable>
        );
        if (index === 0) {
          return [table];
        }
        return [
          <SectionRule className="my-3" key={`${cadence}-rule`} />,
          table,
        ];
      })}
    </div>
  );
}

export { StreakTable };
