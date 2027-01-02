import { and, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { isPossibleDay } from "@/rules/features/schedules/schedule.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { FIRST_AIM } from "@/shared/constants/schedules.ts";
import { localDate } from "@/shared/local-date.ts";
import type { SampleGoal, SampleHabit, SamplePerson, SampleTask } from "./sample-goal.ts";
import { pastDays, pastMoment, possibleAge, type SampleClock } from "./sample-history.ts";

interface FilledGoal {
  readonly clock: SampleClock;
  readonly goalId: GoalId;
  readonly people: Readonly<Record<SamplePerson, User>>;
  readonly ended: number | undefined;
}

/** A habit to check off today, in the way that the site does it. */
interface TodaysHabit {
  readonly goalId: GoalId;
  readonly passageId: PassageId;
  readonly id: TaskId;
  readonly times: number;
}

interface StoredItem {
  readonly id: TaskId;
  readonly number: number | null;
}

const ADDED_HOUR = 6;
const TASK_HOUR = 16;
// A check-off earns from 1 to this much gold.
const MOST_GOLD = 15;
// Shares no factor with the most gold, so check-offs in a row earn every amount.
const GOLD_STEP = 7;

/** The gold of a past check-off. It looks random, but is the same on every run. */
function sampleGold(place: number): number {
  return 1 + ((place * GOLD_STEP) % MOST_GOLD);
}

async function addItem(
  { goalId, people: { owner } }: FilledGoal,
  passageId: PassageId,
  item: Omit<Extract<TaskChange, { kind: "add" }>, "kind">,
): Promise<void> {
  const added = await writePassageContents(owner.id, goalId, passageId, { kind: "add", ...item });
  requireTestCondition(added.kind === "saved", `“${item.text}” was not saved`);
}

/** Finds an item, and makes it as old as its history. */
async function storedItem(
  { clock, goalId }: FilledGoal,
  passageId: PassageId,
  text: string,
  age: number,
): Promise<StoredItem> {
  const createdAt = pastMoment(clock, age, { hour: ADDED_HOUR });
  const [item] = await getDb()
    .update(tasks)
    .set({ createdAt })
    .where(and(eq(tasks.passageId, passageId), eq(tasks.text, text)))
    .returning({ id: tasks.id, number: tasks.taskNumber });
  requireTestCondition(item !== undefined, `“${text}” is in the goal`);
  await getDb()
    .update(events)
    .set({ gainedAt: createdAt, recordedAt: createdAt })
    .where(and(eq(events.goalId, goalId), eq(events.source, item.id)));
  return item;
}

async function fillHabit(
  filled: FilledGoal,
  passageId: PassageId,
  { text, schedule, hour, phases, people = ["owner"], today = 0 }: SampleHabit,
): Promise<TodaysHabit> {
  const { clock, goalId, ended } = filled;
  const since = phases[0].from;
  const { id, number } = await storedItem(filled, passageId, text, since);
  await getDb()
    .update(tasks)
    .set({ recurringSince: pastMoment(clock, since, { hour: ADDED_HOUR }) })
    .where(eq(tasks.id, id));
  const { days, aim = FIRST_AIM } = schedule;
  const moments = pastDays(clock, { days, phases, ended }).flatMap(({ age, times }) =>
    Array.from({ length: times }, (_, turn) => pastMoment(clock, age, { hour, turn })),
  );
  await getDb()
    .insert(events)
    .values(
      moments.map((at, place) => ({
        userId: filled.people[people[place % people.length] ?? "owner"].id,
        event: "checking-off",
        goalId,
        source: String(number),
        checkOffCadence: aim.cadence,
        gold: sampleGold(place),
        gainedAt: at,
        recordedAt: at,
      })),
    );
  const isToday = isPossibleDay(days, localDate(clock.now, clock.timeZone));
  return { goalId, passageId, id, times: isToday ? today : 0 };
}

async function fillTask(
  filled: FilledGoal,
  passageId: PassageId,
  { text, days, added, done }: SampleTask,
): Promise<void> {
  const { clock, goalId, people } = filled;
  const { id, number } = await storedItem(filled, passageId, text, added);
  if (done === undefined) {
    return;
  }
  const at = pastMoment(clock, possibleAge(clock, days, done), { hour: TASK_HOUR });
  await getDb()
    .update(tasks)
    .set({ checkedOff: true, checkedOffOn: localDate(at, clock.timeZone) })
    .where(eq(tasks.id, id));
  await getDb()
    .insert(events)
    .values({
      userId: people.owner.id,
      event: "checking-off",
      goalId,
      source: String(number),
      gold: sampleGold(done),
      gainedAt: at,
      recordedAt: at,
    });
}

/** Adds a goal's habits and tasks, and the history of each. */
async function fillSampleItems(
  filled: FilledGoal,
  sample: SampleGoal,
): Promise<readonly TodaysHabit[]> {
  const passages = await startingPassages(filled.people.owner.id, filled.goalId);
  // Each item takes the next place in its goal, so they're added in order.
  const today = await Array.fromAsync(sample.habits, async (habit) => {
    const { text, schedule } = habit;
    await addItem(filled, passages.habits.id, { text, schedule });
    return await fillHabit(filled, passages.habits.id, habit);
  });
  await Array.fromAsync(sample.tasks ?? [], async (task) => {
    const { text, days } = task;
    await addItem(filled, passages.tasks.id, { text, schedule: { days } });
    await fillTask(filled, passages.tasks.id, task);
  });
  return today;
}

export type { FilledGoal, TodaysHabit };
export { ADDED_HOUR, fillSampleItems };
