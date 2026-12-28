import type {
  Cadence,
  DayMark,
  MarkChange,
  MarkRow,
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { addDays, dateMoment, localDate } from "@/shared/local-date.ts";
import { utcDate } from "@/shared/utc-date.ts";

const YEAR_AND_MONTH: number = "YYYY-MM".length;

function periodOf(date: LocalDate, cadence: Cadence): LocalDate {
  if (cadence === "weekly") {
    const dayBefore = dateMoment(addDays(date, -1));
    return addDays(date, -dayBefore.getUTCDay());
  }
  if (cadence === "monthly") {
    return `${date.slice(0, YEAR_AND_MONTH)}-01`;
  }
  return date;
}

function addPeriods(
  date: LocalDate,
  cadence: Cadence,
  count: number,
): LocalDate {
  if (cadence === "weekly") {
    return addDays(periodOf(date, cadence), count * DAYS_PER_WEEK);
  }
  if (cadence === "monthly") {
    const first = dateMoment(periodOf(date, cadence));
    first.setUTCMonth(first.getUTCMonth() + count);
    return utcDate(first);
  }
  return addDays(date, count);
}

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

function periodsUpTo(
  last: LocalDate,
  cadence: Cadence,
  count: number,
): LocalDate[] {
  return Array.from({ length: count }, (_, place) =>
    addPeriods(last, cadence, place - count + 1),
  );
}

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
