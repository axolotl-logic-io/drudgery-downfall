import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { TextLink } from "@/components/base/typography.tsx";
import type { Mark } from "@/components/features/streaks/mark.ts";
import { PeriodHeading } from "@/components/features/streaks/period-heading.tsx";
import { StreakSquare } from "@/components/features/streaks/streak-square.tsx";
import { STREAK_TABLE_PERIODS } from "@/constants/features/streaks/streaks.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import { formatCount } from "@/copy/shared/count.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { Cadence, MarkRow } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  markRows,
  periodOf,
  sharedPeriods,
  streakLengths,
} from "@/rules/features/streaks/streaks.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const ROW =
  "grid grid-cols-streak items-center @max-streak-table:grid-cols-streak-compact";

interface TaskRow extends MarkRow {
  readonly grimoire: StreakGrimoire["grimoire"];
  readonly streak: number;
  // The first date of the grimoire's own current period.
  readonly current: LocalDate;
}

// Every grimoire's tasks of one cadence, in one run of rows.
function taskRows(
  grimoires: readonly StreakGrimoire[],
  cadence: Cadence,
  dates: readonly LocalDate[],
): readonly TaskRow[] {
  return grimoires.flatMap(({ grimoire, history, tasks }) => {
    const repeating = tasks.filter((task) => task.cadence === cadence);
    const lengths = streakLengths(history, repeating);
    return markRows(history, repeating, dates).map((row) => ({
      ...row,
      grimoire,
      streak: lengths.get(row.number) ?? 0,
      current: periodOf(history.today, cadence),
    }));
  });
}

// One task: its name and grimoire, its squares, and its streak with the unit,
// since the units differ down the widget. On a phone the name stands above the
// squares.
function RecurringTaskRow({
  row,
  cadence,
  dates,
  onMark,
}: {
  readonly row: TaskRow;
  readonly cadence: Cadence;
  readonly dates: readonly LocalDate[];
  readonly onMark: (change: Mark) => void;
}): JSX.Element {
  const { grimoire, streak } = row;
  return (
    <tr
      className={mergeClasses(ROW, "border-line-row border-t first:border-t-0")}
    >
      <th
        className="py-2 ps-3 text-start font-normal wrap-anywhere @max-streak-table:col-span-7 @max-streak-table:row-start-1 @max-streak-table:ps-0 @max-streak-table:pb-0"
        scope="row"
      >
        <span className="flex flex-wrap items-baseline gap-x-2">
          {row.text}
          <span className="text-xs text-muted">
            <TextLink href={grimoirePath(grimoire.id)}>
              {grimoire.name}
            </TextLink>
          </span>
        </span>
      </th>
      {row.marks.map((mark, index) => {
        const date = dates[index] ?? "";
        return (
          <StreakSquare
            cadence={cadence}
            current={date === row.current}
            date={date}
            grimoireId={grimoire.id}
            key={date}
            mark={mark}
            number={row.number}
            onMark={onMark}
            text={row.text}
          />
        );
      })}
      <td className="text-end tabular-nums @max-streak-table:col-start-8 @max-streak-table:row-span-2 @max-streak-table:row-start-1">
        <strong>{formatCount(streak)}</strong>
        <span className="block text-xs text-muted">
          {HOME_COPY.streakUnit(streak, cadence)}
        </span>
      </td>
    </tr>
  );
}

// One cadence's part of the Recurring tasks widget: its name and when it resets, on the same
// line as its last seven periods, then its tasks. A cadence without tasks
// takes no room.
function CadenceSection({
  cadence,
  grimoires,
  today,
  onMark,
}: {
  readonly cadence: Cadence;
  readonly grimoires: readonly StreakGrimoire[];
  readonly today: LocalDate | undefined;
  readonly onMark: (change: Mark) => void;
}): JSX.Element | null {
  const dates = sharedPeriods(
    grimoires.map(({ history }) => history.today),
    cadence,
    STREAK_TABLE_PERIODS,
  );
  const rows = taskRows(grimoires, cadence, dates);
  if (rows.length === 0) {
    return null;
  }
  const { heading, label, starts } = CADENCE_COPY.words(cadence);
  return (
    <table
      aria-label={heading}
      className="flex w-full flex-col border-t border-line pt-1 first:border-t-0 first:pt-0"
    >
      <thead className="flex flex-col">
        <tr className={ROW}>
          <th
            className="flex flex-col py-1 text-start @max-streak-table:col-span-full @max-streak-table:flex-row @max-streak-table:items-baseline @max-streak-table:gap-x-2 @max-streak-table:pb-0"
            scope="col"
          >
            <span className="font-semibold">{label}</span>
            <span className="text-xs font-normal text-muted">{starts}</span>
          </th>
          {dates.map((date) => (
            <PeriodHeading
              cadence={cadence}
              key={date}
              start={date}
              today={today}
            />
          ))}
          <th className="self-end py-1 text-end text-xs text-muted" scope="col">
            {HOME_COPY.streakColumn}
          </th>
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {rows.map((row) => (
          <RecurringTaskRow
            cadence={cadence}
            dates={dates}
            key={`${row.grimoire.id}-${row.number}`}
            onMark={onMark}
            row={row}
          />
        ))}
      </tbody>
    </table>
  );
}

export { CadenceSection };
