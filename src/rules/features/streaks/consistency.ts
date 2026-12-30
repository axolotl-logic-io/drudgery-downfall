import type {
  TaskConsistency,
  TaskYear,
  WeekdayShare,
} from "@/domain/features/streaks/consistency.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type {
  Cadence,
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  addPeriods,
  firstPeriod,
  periodOf,
} from "@/rules/features/streaks/streaks.ts";
import { AVERAGES, YEAR_PERIODS } from "@/shared/constants/consistency.ts";
import {
  DAYS_PER_WEEK,
  MONTHS_PER_YEAR,
  MS_PER_DAY,
} from "@/shared/constants/time.ts";
import { addDays, dateMoment } from "@/shared/local-date.ts";

const TENTHS = 10;

function periodsBetween(
  start: LocalDate,
  end: LocalDate,
  cadence: Cadence,
): number {
  const [from, to] = [start, end].map((date) =>
    dateMoment(periodOf(date, cadence)),
  );
  if (from === undefined || to === undefined) {
    return 0;
  }
  if (cadence === "monthly") {
    const years = to.getUTCFullYear() - from.getUTCFullYear();
    return years * MONTHS_PER_YEAR + to.getUTCMonth() - from.getUTCMonth();
  }
  const days = Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
  return cadence === "weekly" ? days / DAYS_PER_WEEK : days;
}

function mondayPlace(date: LocalDate): number {
  return dateMoment(addDays(date, -1)).getUTCDay();
}

function weekdayShares(
  weekdays: readonly number[],
  cadence: Cadence,
  { last, count }: { readonly last: LocalDate; readonly count: number },
): readonly WeekdayShare[] {
  const lastPlace = mondayPlace(last);
  return Array.from({ length: DAYS_PER_WEEK }, (_, place) => {
    const done = weekdays[place] ?? 0;
    if (cadence !== "daily") {
      return { done, of: count };
    }
    const daysBack = (lastPlace - place + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    const of = Math.max(0, Math.ceil((count - daysBack) / DAYS_PER_WEEK));
    return { done, of };
  });
}

function shareDone(marks: readonly boolean[]): number {
  return marks.filter(Boolean).length / marks.length;
}

function rollingAverage(
  marks: readonly boolean[],
  cadence: Cadence,
): Pick<TaskConsistency, "average" | "change" | "line"> {
  const { perUnit, over, smooth } = AVERAGES[cadence];
  if (marks.length < smooth) {
    return { average: undefined, change: undefined, line: [] };
  }
  const first = Math.max(smooth, marks.length - over + 1);
  const line = Array.from({ length: marks.length - first + 1 }, (_, place) =>
    shareDone(marks.slice(first + place - smooth, first + place)),
  );
  const [start] = line;
  const end = line.at(-1);
  let change: number | undefined;
  if (line.length > 1 && start !== undefined && end !== undefined) {
    change = Math.round((end - start) * perUnit * TENTHS) / TENTHS;
  }
  return { average: shareDone(marks.slice(-over)) * perUnit, change, line };
}

function consistencyOf(
  { today, timeZone }: Pick<TaskHistory, "today" | "timeZone">,
  { createdAt, recurringSince, cadence }: TrackedTask,
  year: Omit<TaskYear, "grimoireId" | "number">,
): Pick<TaskConsistency, "average" | "change" | "line" | "weekdays"> {
  const done = new Set(year.recent);
  // The unfinished period counts only when it is done.
  const newest = done.has(0) ? 0 : 1;
  const first = firstPeriod({ createdAt, recurringSince }, cadence, timeZone);
  const oldest = Math.max(
    periodsBetween(first, today, cadence),
    year.oldest ?? 0,
  );
  const count = Math.min(YEAR_PERIODS[cadence], oldest - newest + 1);
  const { over, smooth } = AVERAGES[cadence];
  const shown = Math.min(count, over + smooth - 1);
  const marks = Array.from({ length: shown }, (_, place) =>
    done.has(newest + shown - 1 - place),
  );
  return {
    weekdays: weekdayShares(year.weekdays, cadence, {
      last: addPeriods(today, cadence, -newest),
      count,
    }),
    ...rollingAverage(marks, cadence),
  };
}

const NOTHING_DONE = { weekdays: [], recent: [], oldest: null };

function tasksConsistency(
  streaks: readonly StreakGrimoire[],
  years: readonly TaskYear[],
): readonly TaskConsistency[] {
  return streaks.flatMap(({ grimoire, history, tasks }) =>
    tasks.map((task) => ({
      grimoire,
      number: task.number,
      text: task.text,
      cadence: task.cadence,
      ...consistencyOf(
        history,
        task,
        years.find(
          ({ grimoireId, number }) =>
            grimoireId === grimoire.id && number === task.number,
        ) ?? NOTHING_DONE,
      ),
    })),
  );
}

export { tasksConsistency };
