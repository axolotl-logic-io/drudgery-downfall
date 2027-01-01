import { describe, expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { checkedNumbers, counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGoals } from "./two-goals-test-kit.ts";

async function tasksAndHabits(): Promise<{
  readonly change: (
    passageId: Passage["id"],
    change: Parameters<typeof writePassageContents>[3],
  ) => ReturnType<typeof writePassageContents>;
  readonly order: (passageId: Passage["id"]) => Promise<readonly string[]>;
  readonly tasks: Passage;
  readonly habits: Passage;
  readonly task: Task;
  readonly speak: Task;
  readonly save: Task;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const goal = await data.goal("Trip to Lisbon");
  const { tasks, habits } = await startingPassages(owner.id, goal.id);
  function change(
    passageId: Passage["id"],
    body: Parameters<typeof writePassageContents>[3],
  ): ReturnType<typeof writePassageContents> {
    return writePassageContents(owner.id, goal.id, passageId, body);
  }
  async function order(passageId: Passage["id"]): Promise<readonly string[]> {
    const rows = await readTasksNow(owner.id, goal.id, passageId);
    return rows.map(({ id }) => id);
  }
  const task = await data.task(goal, "Buy the train tickets");
  await change(habits.id, { kind: "add", text: "Practice Portuguese" });
  await change(habits.id, { kind: "add", text: "Save ten euros" });
  const [speak, save] = await readTasksNow(owner.id, goal.id, habits.id);
  requireTestCondition(speak !== undefined && save !== undefined, "Habits has two habits");
  return { change, order, tasks, habits, task, speak, save };
}

describe("moving a task to another collection of its goal", () => {
  test("puts it just before the task it was dropped on", async () => {
    const { change, order, tasks, habits, task, speak, save } = await tasksAndHabits();

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: habits.id,
      before: save.id,
    });
    requireTestCondition(moved.kind === "saved", "The task was moved");

    await expect(order(habits.id)).resolves.toStrictEqual([speak.id, task.id, save.id]);
  });

  test("puts it at the end when the task it was dropped on isn't in that collection", async () => {
    const { change, order, tasks, habits, task, speak, save } = await tasksAndHabits();
    await change(tasks.id, { kind: "add", text: "Renew the passport" });
    const [, passport] = await order(tasks.id);
    requireTestCondition(passport !== undefined, "Tasks has a second task");

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: habits.id,
      before: TASK_ID.parse(passport),
    });

    expect(moved.kind).toBe("saved");
    await expect(order(habits.id)).resolves.toStrictEqual([speak.id, save.id, task.id]);
  });

  test("makes a habit of a task, which keeps its number, and a task of a habit", async () => {
    const { owner, origin, tasks, task } = await twoGoals();
    const { habits } = await startingPassages(owner.id, origin.id);
    function move(from: Passage, to: Passage): ReturnType<typeof writePassageContents> {
      return writePassageContents(owner.id, origin.id, from.id, {
        kind: "move",
        id: task.id,
        destination: to.id,
      });
    }

    await expect(move(tasks, habits)).resolves.toMatchObject({ kind: "saved" });
    const [habit] = await tasksOf(habits);

    expect(habit).toMatchObject({
      id: task.id,
      taskNumber: 1,
      checkedOff: false,
      recurring: true,
      cadence: "daily",
      movedAt: null,
    });
    expect(habit?.recurringSince).toBeInstanceOf(Date);

    await expect(move(habits, tasks)).resolves.toMatchObject({ kind: "saved" });
    await expect(tasksOf(tasks)).resolves.toMatchObject([
      { id: task.id, taskNumber: 1, recurring: false, recurringSince: null },
    ]);
  });

  test("gives up its number and check-off as a tally, and takes a new number as a task again", async () => {
    const { owner, origin, tasks: passage, task } = await twoGoals("daily");
    const { passage: tallies } = await counts(owner.id, origin.id);
    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "move",
      id: task.id,
      destination: tallies.id,
    });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual([]);
    await expect(tasksOf(tallies)).resolves.toMatchObject([
      { text: "Words learned" },
      { id: task.id, taskNumber: null, checkedOff: false, movedAt: null },
    ]);

    await writePassageContents(owner.id, origin.id, tallies.id, {
      kind: "move",
      id: task.id,
      destination: passage.id,
    });

    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: task.id, taskNumber: 2, checkedOff: false },
    ]);
  });

  test.for([
    { type: "tasks", days: [] },
    { type: "habits", days: EVERY_DAY },
  ] as const)("gives a tally without days $days in $type", async ({ type, days }) => {
    const { owner, origin } = await twoGoals();
    const { passage: tallies } = await counts(owner.id, origin.id);
    const destination = (await startingPassages(owner.id, origin.id))[type];
    const [tally] = await tasksOf(tallies);
    requireTestCondition(tally !== undefined, "Tallies has a tally");

    expect(tally.days).toStrictEqual([]);

    await writePassageContents(owner.id, origin.id, tallies.id, {
      kind: "move",
      id: tally.id,
      destination: destination.id,
    });

    expect((await tasksOf(destination)).find(({ id }) => id === tally.id)?.days).toStrictEqual(
      days,
    );
  });

  test("is refused for its own passage and for an essay", async () => {
    const { owner, origin, tasks: passage, task } = await twoGoals();
    const { essayId } = await testEssay(owner.id, origin.id, "Draft");

    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "move",
        id: task.id,
        destination: passage.id,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "move",
        id: task.id,
        destination: essayId,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(tasksOf(passage)).resolves.toMatchObject([{ id: task.id }]);
  });
});

describe("an edit that changes a task's kind", () => {
  const WEEKLY = { days: [1, 3], aim: { times: 2, cadence: "weekly" } } as const;

  test("saves the kind, the text and the schedule together", async () => {
    const { change, tasks, habits, task } = await tasksAndHabits();

    await expect(
      change(tasks.id, {
        kind: "edit",
        id: task.id,
        text: "Check the train times",
        schedule: { days: [...WEEKLY.days], aim: WEEKLY.aim },
        destination: habits.id,
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(tasksOf(tasks)).resolves.toStrictEqual([]);
    expect((await tasksOf(habits)).find(({ id }) => id === task.id)).toMatchObject({
      text: "Check the train times",
      recurring: true,
      days: WEEKLY.days,
      aimTimes: 2,
      cadence: "weekly",
    });
  });

  test("makes a repeatable task one-off when nothing else changes", async () => {
    const { change, tasks, habits, speak, save } = await tasksAndHabits();

    await expect(
      change(habits.id, { kind: "edit", id: speak.id, text: speak.text, destination: tasks.id }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(tasksOf(habits)).resolves.toMatchObject([{ id: save.id }]);
    expect((await tasksOf(tasks)).find(({ id }) => id === speak.id)).toMatchObject({
      recurring: false,
      recurringSince: null,
    });
  });

  test("changes nothing when the other list already has the new text", async () => {
    const { change, tasks, habits, task, save } = await tasksAndHabits();

    await expect(
      change(tasks.id, { kind: "edit", id: task.id, text: save.text, destination: habits.id }),
    ).resolves.toMatchObject({ kind: "duplicate", text: save.text });
    await expect(tasksOf(tasks)).resolves.toMatchObject([{ id: task.id, text: task.text }]);
  });

  test("takes the move back when the rest of the edit is refused", async () => {
    const { change, tasks, habits, speak } = await tasksAndHabits();

    await expect(
      change(habits.id, {
        kind: "edit",
        id: speak.id,
        text: speak.text,
        schedule: { days: [...WEEKLY.days], aim: WEEKLY.aim },
        destination: tasks.id,
      }),
    ).rejects.toThrow();
    expect((await tasksOf(habits)).find(({ id }) => id === speak.id)).toMatchObject({
      recurring: true,
    });
  });
});
