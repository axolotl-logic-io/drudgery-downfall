import { describe, expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { checkedNumbers, counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

// A grimoire's Tasks with one task, and Ideas with Pack and then Book.
async function tasksAndIdeas(): Promise<{
  readonly change: (
    passageId: Passage["id"],
    change: Parameters<typeof writePassageContents>[3],
  ) => ReturnType<typeof writePassageContents>;
  readonly order: (passageId: Passage["id"]) => Promise<readonly string[]>;
  readonly tasks: Passage;
  readonly ideas: Passage;
  readonly task: Task;
  readonly pack: Task;
  readonly book: Task;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const grimoire = await data.grimoire("Trip to Lisbon");
  const { tasks, ideas } = await startingPassages(owner.id, grimoire.id);
  function change(
    passageId: Passage["id"],
    body: Parameters<typeof writePassageContents>[3],
  ): ReturnType<typeof writePassageContents> {
    return writePassageContents(owner.id, grimoire.id, passageId, body);
  }
  async function order(passageId: Passage["id"]): Promise<readonly string[]> {
    const rows = await readTasksNow(owner.id, grimoire.id, passageId);
    return rows.map(({ id }) => id);
  }
  const task = await data.task(grimoire, "Buy the train tickets");
  await change(ideas.id, { kind: "add", text: "Pack light" });
  await change(ideas.id, { kind: "add", text: "Book a tram tour" });
  const [pack, book] = await readTasksNow(owner.id, grimoire.id, ideas.id);
  requireTestCondition(
    pack !== undefined && book !== undefined,
    "Ideas has two tasks",
  );
  return { change, order, tasks, ideas, task, pack, book };
}

describe("moving a task to another passage of its grimoire", () => {
  test("puts it just before the task it was dropped on", async () => {
    const { change, order, tasks, ideas, task, pack, book } =
      await tasksAndIdeas();

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: ideas.id,
      before: book.id,
    });
    requireTestCondition(moved.kind === "saved", "The task was moved");

    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      task.id,
      book.id,
    ]);
  });

  test("is refused when that passage has a task with its text", async () => {
    const { change, order, tasks, ideas, task, pack, book } =
      await tasksAndIdeas();
    await change(ideas.id, { kind: "add", text: "buy the train tickets" });
    const [, , tickets] = await order(ideas.id);

    await expect(
      change(tasks.id, { kind: "move", id: task.id, destination: ideas.id }),
    ).resolves.toStrictEqual({
      kind: "duplicate",
      text: "buy the train tickets",
      checkedOff: false,
    });
    await expect(order(tasks.id)).resolves.toStrictEqual([task.id]);
    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      book.id,
      tickets,
    ]);
  });

  test("puts it at the end when the task it was dropped on isn't in that passage", async () => {
    const { change, order, tasks, ideas, task, pack, book } =
      await tasksAndIdeas();
    await change(tasks.id, { kind: "add", text: "Renew the passport" });
    const [, passport] = await order(tasks.id);
    requireTestCondition(passport !== undefined, "Tasks has a second task");

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: ideas.id,
      before: TASK_ID.parse(passport),
    });

    expect(moved.kind).toBe("saved");
    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      book.id,
      task.id,
    ]);
  });

  test("keeps its number and check-off in a Tasks passage", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires("daily");
    const plans = await savedPassage(owner.id, origin.id, {
      name: "Plans",
      type: "task",
    });
    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "move",
      id: task.id,
      destination: plans.id,
    });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(tasksOf(plans)).resolves.toMatchObject([
      {
        id: task.id,
        taskNumber: 1,
        checkedOff: true,
        recurring: true,
        movedAt: null,
      },
    ]);
  });

  test("gives up its number and check-off as a tally, and takes a new number as a task again", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires("daily");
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

  test("is refused for its own passage and for an essay", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires();
    const essay = await savedPassage(owner.id, origin.id, {
      name: "Draft",
      type: "essay",
    });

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
        destination: essay.id,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(tasksOf(passage)).resolves.toMatchObject([{ id: task.id }]);
  });
});
