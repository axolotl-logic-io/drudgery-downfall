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
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { EVERY_DAY, FIRST_AIM } from "@/shared/constants/schedules.ts";
import { addDays, localDate } from "@/shared/local-date.ts";
import type {
  SampleGoal,
  SampleHabit,
  SamplePerson,
  SampleTally,
  SampleTask,
} from "./sample-goal.ts";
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
// A check-off finds gold one time in three, and about this much of it.
const GOLD_EVERY = 3;
const GOLD = 10;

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
  const days = schedule?.days ?? EVERY_DAY;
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
        checkOffCadence: (schedule?.aim ?? FIRST_AIM).cadence,
        gold: place % GOLD_EVERY === 0 ? GOLD : 0,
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
      gainedAt: at,
      recordedAt: at,
    });
}

async function fillTally(
  filled: FilledGoal,
  passageId: PassageId,
  { text, days, phases, amounts }: SampleTally,
): Promise<void> {
  const { clock, goalId, ended } = filled;
  const { id } = await storedItem(filled, passageId, text, phases[0].from);
  const today = localDate(clock.now, clock.timeZone);
  const counted = pastDays(clock, { days: days.length === 0 ? EVERY_DAY : days, phases, ended });
  await getDb()
    .insert(tallyDays)
    .values(
      counted.map(({ age }, place) => ({
        goalId,
        taskId: id,
        localDate: addDays(today, -age),
        total: amounts[place % amounts.length] ?? amounts[0],
      })),
    );
}

/** Adds a goal's habits, tasks and tallies, and the history of each. */
async function fillSampleItems(
  filled: FilledGoal,
  sample: SampleGoal,
): Promise<{ readonly tallies: PassageId; readonly today: readonly TodaysHabit[] }> {
  const passages = await startingPassages(filled.people.owner.id, filled.goalId);
  // Each item takes the next place in its goal, so they're added in order.
  const today = await Array.fromAsync(sample.habits, async (habit) => {
    const { text, schedule } = habit;
    if (schedule !== undefined) {
      await addItem(filled, passages.habits.id, { text, schedule });
    }
    return await fillHabit(filled, passages.habits.id, habit);
  });
  await Array.fromAsync(sample.tasks ?? [], async (task) => {
    const { text, days, label } = task;
    await addItem(filled, passages.tasks.id, { text, schedule: { days }, label });
    await fillTask(filled, passages.tasks.id, task);
  });
  await Array.fromAsync(sample.tallies ?? [], async (tally) => {
    const { text, days } = tally;
    await addItem(filled, passages.tallies.id, { text, schedule: { days } });
    await fillTally(filled, passages.tallies.id, tally);
  });
  return { tallies: passages.tallies.id, today };
}

export type { FilledGoal, TodaysHabit };
export { ADDED_HOUR, fillSampleItems };
