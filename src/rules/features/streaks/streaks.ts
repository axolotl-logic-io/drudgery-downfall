// The streaks of a grimoire's recurring tasks. A recurring task repeats daily,
// weekly or monthly: its cadence. Its period is the day, the week from Monday
// or the month that holds a date, each starting at midnight in the grimoire
// owner's time zone (src/server/shared/db/grimoire-today.ts). A task was done
// in a period when someone checked it off on a date in it. A streak is a
// recurring task's run of consecutive periods with it done, and its chain shows
// its recent periods. It imports nothing from the server, because the browser
// shows the streaks of the tasks as they change.
import { DAYS_PER_WEEK } from "@/constants/shared/time.ts";
import type {
  Cadence,
  DayMark,
  MarkChange,
  MarkRow,
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { addDays, localDate } from "@/util/shared/local-date.ts";

// A date's year and month, as YYYY-MM.
const YEAR_AND_MONTH: number = "YYYY-MM".length;

// The first date of the period that holds date: the date itself, the
// Monday of its week, or the 1st of its month.
function periodOf(date: LocalDate, cadence: Cadence): LocalDate {
  if (cadence === "weekly") {
    // getUTCDay counts from Sunday, so the day before gives the days since
    // Monday.
    const dayBefore = new Date(`${addDays(date, -1)}T00:00:00Z`);
    return addDays(date, -dayBefore.getUTCDay());
  }
  if (cadence === "monthly") {
    return `${date.slice(0, YEAR_AND_MONTH)}-01`;
  }
  return date;
}

// The first date of the period count periods after the one that holds
// date, or before it when count is negative.
function addPeriods(
  date: LocalDate,
  cadence: Cadence,
  count: number,
): LocalDate {
  if (cadence === "weekly") {
    return addDays(periodOf(date, cadence), count * DAYS_PER_WEEK);
  }
  if (cadence === "monthly") {
    const first = new Date(`${periodOf(date, cadence)}T00:00:00Z`);
    first.setUTCMonth(first.getUTCMonth() + count);
    return first.toISOString().slice(0, 10);
  }
  return addDays(date, count);
}

// The first date of a task's first period: the one it was added in, or first
// repeated in if that is later. A task saved without the moment it first
// repeated counts from when it was added.
function firstPeriod(
  {
    createdAt,
    recurringSince,
  }: Pick<TrackedTask, "createdAt"> & {
    readonly recurringSince: Date | null | undefined;
  },
  cadence: Cadence,
  timeZone: string,
): LocalDate {
  const first = Math.max(
    createdAt.getTime(),
    (recurringSince ?? createdAt).getTime(),
  );
  return periodOf(localDate(new Date(first), timeZone), cadence);
}

// A task's mark in the period that holds a date: after the grimoire's current
// one, untracked; in the current period, done once checked off and pending
// until then; before it, done when someone checked it off on a date in it, and
// otherwise unadded before the task's first period and missed from it.
function markOn(
  history: TaskHistory,
  done: ReadonlySet<LocalDate>,
  task: TrackedTask,
  date: LocalDate,
): DayMark {
  const period = periodOf(date, task.cadence);
  const current = periodOf(history.today, task.cadence);
  if (period > current) {
    return "untracked";
  }
  if (period === current) {
    if (task.done) {
      return "done";
    }
    return "pending";
  }
  if (done.has(period)) {
    return "done";
  }
  if (period < firstPeriod(task, task.cadence, history.timeZone)) {
    return "unadded";
  }
  return "missed";
}

// The first dates of the periods someone checked off a task in.
function donePeriods(
  history: TaskHistory,
  { number, cadence }: Pick<TrackedTask, "number" | "cadence">,
): ReadonlySet<LocalDate> {
  return new Set(
    history.checkOffs
      .find((each) => each.number === number)
      ?.dates.map((date) => periodOf(date, cadence)),
  );
}

function checkOffDates(
  history: TaskHistory,
  number: number,
): readonly LocalDate[] {
  return history.checkOffs.find((each) => each.number === number)?.dates ?? [];
}

// Each recurring task's streak length, by its number. A period before the
// current one without a check-off ends a streak.
function streakLengths(
  history: TaskHistory,
  tasks: readonly TrackedTask[],
): ReadonlyMap<number, number> {
  const found = new Map<number, number>();
  for (const task of tasks) {
    const done = donePeriods(history, task);
    let count = 0;
    if (task.done) {
      count = 1;
    }
    let period = addPeriods(history.today, task.cadence, -1);
    while (done.has(period)) {
      count += 1;
      period = addPeriods(period, task.cadence, -1);
    }
    found.set(task.number, count);
  }
  return found;
}

// The first dates of the count periods up to the one that holds last,
// oldest first.
function periodsUpTo(
  last: LocalDate,
  cadence: Cadence,
  count: number,
): LocalDate[] {
  return Array.from({ length: count }, (_, place) =>
    addPeriods(last, cadence, place - count + 1),
  );
}

// Each recurring task's mark in the period that holds each date.
function markRows(
  history: TaskHistory,
  tasks: readonly TrackedTask[],
  dates: readonly LocalDate[],
): readonly MarkRow[] {
  return tasks.map((task) => {
    const done = donePeriods(history, task);
    return {
      number: task.number,
      text: task.text,
      marks: dates.map((each) => markOn(history, done, task, each)),
    };
  });
}

// The periods of a cadence several grimoires' rows share: count of them, up to
// the one that holds the newest of the grimoires' todays, which differ when
// their owners' time zones do. With no grimoires there are none.
function sharedPeriods(
  todays: readonly LocalDate[],
  cadence: Cadence,
  count: number,
): readonly LocalDate[] {
  const newest = todays.toSorted().at(-1);
  if (newest === undefined) {
    return [];
  }
  return periodsUpTo(newest, cadence, count);
}

// A grimoire's history and recurring tasks after a change of one task's mark in
// one period: in the current period it is the task's own check, and in an
// earlier one it is whether someone checked it off in it.
function withMark<Task extends TrackedTask>(
  history: TaskHistory,
  tasks: readonly Task[],
  { number, date, done }: MarkChange,
): { readonly history: TaskHistory; readonly tasks: readonly Task[] } {
  const marked = tasks.find((task) => task.number === number);
  if (marked === undefined) {
    return { history, tasks };
  }
  const period = periodOf(date, marked.cadence);
  if (period === periodOf(history.today, marked.cadence)) {
    return {
      history,
      tasks: tasks.map((task) => {
        if (task !== marked) {
          return task;
        }
        return { ...task, done };
      }),
    };
  }
  const changed = checkOffDates(history, number).filter(
    (each) => periodOf(each, marked.cadence) !== period,
  );
  if (done) {
    changed.push(period);
  }
  return {
    tasks,
    history: {
      ...history,
      checkOffs: [
        ...history.checkOffs.filter((each) => each.number !== number),
        { number, dates: changed.toSorted((a, b) => a.localeCompare(b)) },
      ],
    },
  };
}

export {
  addPeriods,
  firstPeriod,
  markRows,
  periodOf,
  sharedPeriods,
  streakLengths,
  withMark,
};
