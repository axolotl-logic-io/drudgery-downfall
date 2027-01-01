import type {
  HomeGoal,
  HomeItems,
  HomePart,
  HomeTask,
  ItemId,
  ItemRecord,
} from "@/domain/features/home/home-items.ts";
import type { UsualPlace } from "@/domain/features/inbox/inbox-item.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

/** Everything that Home reads about someone's items. */
interface HomeSample extends HomeItems {
  readonly snoozes: readonly { readonly id: ItemId }[];
  readonly usualPlaces: readonly UsualPlace[];
}

const EMPTY_HOME: HomeSample = {
  goals: [],
  tasks: [],
  parts: [],
  records: [],
  snoozes: [],
  usualPlaces: [],
};

const NOT_DONE = ".";
const DONE = "x";

function sampleHomeGoal(values: Pick<HomeGoal, "id" | "name"> & Partial<HomeGoal>): HomeGoal {
  return { motivation: null, today: "2026-04-12", timeZone: "UTC", ...values };
}

/** A habit, a task or a tally, as its collection says. It's for every day. */
function sampleHomeTask(
  values: Pick<HomeTask, "goalId" | "id" | "text" | "passage"> & Partial<HomeTask>,
): HomeTask {
  const { createdAt = new Date("2025-01-10T12:00:00Z"), passage } = values;
  const recurring = passage.type === "habit";
  return {
    taskNumber: null,
    checkedOff: false,
    checkedOffOn: null,
    recurring,
    recurringSince: recurring ? createdAt : null,
    days: [...EVERY_DAY],
    aimTimes: 1,
    cadence: "daily",
    scheduledSince: null,
    label: null,
    createdAt,
    ...values,
  };
}

function sampleHomePart(
  values: Pick<HomePart, "goalId" | "id" | "name" | "type"> & Partial<HomePart>,
): HomePart {
  return { days: [...EVERY_DAY], ...values };
}

/**
 * An item's days, from the oldest to today: "x" for a day with activity, "." for
 * one without, and a number for a habit that was done that many times.
 */
function sampleRecord(id: ItemId, days: string, total: string | null = null): ItemRecord {
  const done = [...days]
    .toReversed()
    .map((mark, age) => ({ mark, age }))
    .filter(({ mark }) => mark !== NOT_DONE);
  return {
    id,
    ages: done.map(({ age }) => age),
    times: done.map(({ mark }) => (mark === DONE ? 1 : Number(mark))),
    total,
  };
}

export type { HomeSample };
export { EMPTY_HOME, sampleHomeGoal, sampleHomePart, sampleHomeTask, sampleRecord };
