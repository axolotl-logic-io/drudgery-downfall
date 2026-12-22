import { describe, expect, test } from "vitest";
import type { Passage } from "@/domain/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/passages/task.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { taskChanges } from "./task-changes-test-kit.ts";

describe("use_case_open_grimoire: a task dragged to another pinned passage", () => {
  // A quest's Tasks with one task, and Ideas with Pack and then Book.
  async function tasksAndIdeas(): Promise<{
    readonly change: (
      listId: Passage["id"],
      change: Parameters<typeof writePassageContents>[3],
    ) => ReturnType<typeof writePassageContents>;
    readonly order: (listId: Passage["id"]) => Promise<readonly string[]>;
    readonly tasks: Passage;
    readonly ideas: Passage;
    readonly task: Task;
    readonly pack: Task;
    readonly book: Task;
  }> {
    const owner = await testUser();
    const data = testData(owner);
    const quest = await data.quest("Trip to Lisbon");
    const [tasks, ideas] = await readPassages(owner.id, quest.id);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined,
      "The quest has Tasks and Ideas",
    );
    function change(
      listId: Passage["id"],
      body: Parameters<typeof writePassageContents>[3],
    ): ReturnType<typeof writePassageContents> {
      return writePassageContents(owner.id, quest.id, listId, body);
    }
    async function order(listId: Passage["id"]): Promise<readonly string[]> {
      const rows = await readTasksNow(owner.id, quest.id, listId);
      return rows.map(({ id }) => id);
    }
    const task = await data.task(quest, "Buy the train tickets");
    await change(ideas.id, { kind: "add", text: "Pack light" });
    await change(ideas.id, { kind: "add", text: "Book a tram tour" });
    const [pack, book] = await readTasksNow(owner.id, quest.id, ideas.id);
    requireTestCondition(
      pack !== undefined && book !== undefined,
      "Ideas has two tasks",
    );
    return { change, order, tasks, ideas, task, pack, book };
  }

  test("lands just before the task it was dropped on", async () => {
    const { change, order, tasks, ideas, task, pack, book } =
      await tasksAndIdeas();

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: ideas.id,
      before: book.id,
    });
    requireTestCondition(moved.result === "saved", "The task was moved");

    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      task.id,
      book.id,
    ]);
  });

  test("goes to the end when the task it was dropped on isn't in that passage", async () => {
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

    expect(moved.result).toBe("saved");
    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      book.id,
      task.id,
    ]);
  });
});

describe("a task placed in its passage", () => {
  test("goes just before the other task and ends an open Redo", async () => {
    const { change } = await taskChanges();
    await change({ kind: "add", text: "Mix" });
    await change({ kind: "add", text: "Proof" });
    const added = await change({ kind: "add", text: "Bake" });
    const [mix, proof, bake] = added.list?.tasks ?? [];
    requireTestCondition(
      mix !== undefined && proof !== undefined && bake !== undefined,
      "Missing tasks",
    );
    const extra = await change({ kind: "add", text: "Cool" });
    requireTestCondition(extra.list !== undefined, "Missing added task");
    const undone = await change({ kind: "undo", version: extra.list.version });
    requireTestCondition(undone.list !== undefined, "Missing Undo version");

    const placed = await change({ kind: "place", id: mix.id, before: bake.id });

    expect(placed.list?.tasks).toMatchObject([
      { id: proof.id },
      { id: mix.id },
      { id: bake.id },
    ]);
    await expect(
      change({ kind: "redo", version: undone.list.version }),
    ).resolves.toMatchObject({ result: "unchanged" });
  });
});
