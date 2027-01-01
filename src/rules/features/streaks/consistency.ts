import type {
  HomeGoal,
  HomeItems,
  HomePart,
  HomeTask,
  ItemRecord,
} from "@/domain/features/home/home-items.ts";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type {
  GoalConsistency,
  ItemAverage,
  ItemConsistency,
  MonitorItem,
  WeekdayShare,
} from "@/domain/features/streaks/consistency.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { habitOf } from "@/rules/features/home/home-items.ts";
import { weekdayNumber } from "@/rules/features/schedules/schedule.ts";
import { AVERAGES, DAYS_PER_MONTH, YEAR_DAYS } from "@/shared/constants/consistency.ts";
import { DAYS_PER_WEEK, MS_PER_DAY } from "@/shared/constants/time.ts";
import { fromMillionths, millionths } from "@/shared/features/tallies/millionths.ts";
import { addDays, dateMoment, localDate } from "@/shared/local-date.ts";

const TENTHS = 10;

type CountedRecord = Pick<ItemRecord, "ages" | "times">;

interface CountedDays {
  /** How many days ago the newest and the oldest counted days were. */
  readonly newest: number;
  readonly count: number;
  readonly timesByAge: ReadonlyMap<number, number>;
}

function daysBetween(start: LocalDate, end: LocalDate): number {
  return Math.round((dateMoment(end).getTime() - dateMoment(start).getTime()) / MS_PER_DAY);
}

/** The days since the item was added, or since its first activity if that is earlier. */
function countedDays(record: CountedRecord | undefined, age = 0): CountedDays {
  const ages = record?.ages ?? [];
  const timesByAge = new Map(ages.map((each, place) => [each, record?.times[place] ?? 0]));
  // Today isn't over, so it counts only when something was done.
  const newest = timesByAge.has(0) ? 0 : 1;
  const oldest = Math.max(age, ages.at(-1) ?? 0);
  const count = Math.max(0, Math.min(YEAR_DAYS, oldest - newest + 1));
  return { newest, count, timesByAge };
}

function weekdayShares(
  days: readonly number[],
  { newest, count, timesByAge }: CountedDays,
  today: LocalDate,
): readonly WeekdayShare[] {
  const last = weekdayNumber(addDays(today, -newest));
  const shares = Array.from({ length: DAYS_PER_WEEK }, (_, place) => {
    const daysBack = (last - 1 - place + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    return {
      done: 0,
      of: Math.max(0, Math.ceil((count - daysBack) / DAYS_PER_WEEK)),
      scheduled: days.length === 0 || days.includes(place + 1),
    };
  });
  for (const age of timesByAge.keys()) {
    const share = shares[weekdayNumber(addDays(today, -age)) - 1];
    if (share !== undefined && age < newest + count) {
      share.done += 1;
    }
  }
  return shares;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function rollingAverage(
  { newest, count, timesByAge }: CountedDays,
  unit: ItemAverage["unit"],
  aimPerDay: number,
): ItemAverage {
  const { perUnit, over, smooth } = AVERAGES[unit];
  if (count < smooth) {
    return { unit, average: undefined, change: undefined, line: [] };
  }
  const shown = Math.min(count, over + smooth - 1);
  const times = Array.from(
    { length: shown },
    (_, place) => timesByAge.get(newest + shown - 1 - place) ?? 0,
  );
  const rates = Array.from({ length: shown - smooth + 1 }, (_, place) =>
    mean(times.slice(place, place + smooth)),
  );
  const [start] = rates;
  const end = rates.at(-1);
  let change: number | undefined;
  if (rates.length > 1 && start !== undefined && end !== undefined) {
    change = Math.round((end - start) * perUnit * TENTHS) / TENTHS;
  }
  const most = Math.max(...rates, aimPerDay);
  return {
    unit,
    average: mean(times.slice(-over)) * perUnit,
    change,
    line: rates.map((rate) => rate / most),
  };
}

type Habit = Pick<HomeTask, "id" | "text" | "days" | "cadence" | "aimTimes">;

function averageUnit({ cadence, aimTimes }: Habit): ItemAverage["unit"] {
  if (cadence === "monthly") {
    return "month";
  }
  return cadence === "daily" && aimTimes > 1 ? "day" : "week";
}

function aimPerDay({ days, cadence, aimTimes }: Habit): number {
  if (cadence === "monthly") {
    return aimTimes / AVERAGES.month.perUnit;
  }
  if (cadence === "weekly") {
    return aimTimes / DAYS_PER_WEEK;
  }
  return (aimTimes * days.length) / DAYS_PER_WEEK;
}

function habitConsistency(
  task: Habit,
  since: LocalDate,
  today: LocalDate,
  record: CountedRecord | undefined,
): ItemConsistency & { readonly kind: "habit" } {
  const counted = countedDays(record, daysBetween(since, today));
  return {
    id: task.id,
    kind: "habit",
    name: task.text,
    days: task.days,
    aim: { times: task.aimTimes, cadence: task.cadence },
    weekdays: weekdayShares(task.days, counted, today),
    average: rollingAverage(counted, averageUnit(task), aimPerDay(task)),
    total: undefined,
  };
}

function countedConsistency<Kind extends "tally" | HomePart["type"]>(
  item: {
    readonly id: ItemConsistency["id"];
    readonly kind: Kind;
    readonly name: string;
    readonly days: readonly number[];
    /** How many days ago it was added, if that is known. */
    readonly age?: number;
  },
  today: LocalDate,
  record: (CountedRecord & Pick<ItemRecord, "total">) | undefined,
): Omit<ItemConsistency, "kind"> & { readonly kind: Kind } {
  const { age, ...shown } = item;
  const counted = countedDays(record, age);
  return {
    ...shown,
    aim: undefined,
    weekdays: weekdayShares(item.days, counted, today),
    average: rollingAverage(counted, "week", item.days.length / DAYS_PER_WEEK),
    total: record?.total ?? "0",
  };
}

function taskItem(task: HomeTask, goal: HomeGoal, record: ItemRecord | undefined): MonitorItem {
  const { id, text: name, days, createdAt } = task;
  if (task.passage.type === "habit") {
    return habitConsistency(task, habitOf(task, goal, record).since, goal.today, record);
  }
  if (task.passage.type === "tally") {
    const age = daysBetween(localDate(createdAt, goal.timeZone), goal.today);
    return countedConsistency({ id, kind: "tally", name, days, age }, goal.today, record);
  }
  return { id, kind: "task", name, days, doneOn: task.checkedOff ? task.checkedOffOn : null };
}

/** The same numbers for one habit or tally, from its whole history. */
function itemConsistency(
  kind: "habit" | "tally",
  item: Habit,
  { since, checkOffs, totals }: ItemHistory,
  today: LocalDate,
): ItemConsistency {
  const recordOf = (days: readonly { date: LocalDate; times: number }[]): CountedRecord => ({
    ages: days.map(({ date }) => daysBetween(date, today)).toReversed(),
    times: days.map(({ times }) => times).toReversed(),
  });
  if (kind === "habit") {
    return habitConsistency(item, since, today, recordOf(checkOffs));
  }
  const { id, text: name, days } = item;
  const counted = totals.filter(({ total }) => Number(total) > 0);
  const recent = counted.filter(({ date }) => daysBetween(date, today) < DAYS_PER_MONTH);
  const sum = recent.reduce((before, { total }) => before + millionths(total), BigInt(0));
  return countedConsistency({ id, kind, name, days, age: daysBetween(since, today) }, today, {
    ...recordOf(counted.map(({ date }) => ({ date, times: 1 }))),
    total: fromMillionths(sum),
  });
}

/** Each active goal's items, with how often someone worked on them. */
function goalsConsistency({ goals, tasks, parts, records }: HomeItems): readonly GoalConsistency[] {
  const recordOf = new Map(records.map((record) => [record.id, record]));
  return goals
    .map((goal) => ({
      goal: { id: goal.id, name: goal.name },
      items: [
        ...tasks
          .filter(({ goalId }) => goalId === goal.id)
          .map((task) => taskItem(task, goal, recordOf.get(task.id))),
        ...parts
          .filter(({ goalId }) => goalId === goal.id)
          .map(({ id, type: kind, name, days }) =>
            countedConsistency({ id, kind, name: name ?? "", days }, goal.today, recordOf.get(id)),
          ),
      ],
    }))
    .filter(({ items }) => items.length > 0);
}

export { goalsConsistency, itemConsistency };
