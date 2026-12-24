import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { tasksOf } from "./relocation-test-kit.ts";
import { taskChanges } from "./task-changes-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("placing a task", () => {
  test("puts it just before the other task and ends an open Redo", async () => {
    const { change } = await taskChanges();
    await change({ kind: "add", text: "Mix" });
    await change({ kind: "add", text: "Proof" });
    const added = await change({ kind: "add", text: "Bake" });
    const [mix, proof, bake] = added.passage?.tasks ?? [];
    requireTestCondition(
      mix !== undefined && proof !== undefined && bake !== undefined,
      "Missing tasks",
    );
    const extra = await change({ kind: "add", text: "Cool" });
    requireTestCondition(extra.passage !== undefined, "Missing added task");
    const undone = await change({
      kind: "undo",
      version: extra.passage.version,
    });
    requireTestCondition(undone.passage !== undefined, "Missing Undo version");

    const placed = await change({ kind: "place", id: mix.id, before: bake.id });

    expect(placed.passage?.tasks).toMatchObject([
      { id: proof.id },
      { id: mix.id },
      { id: bake.id },
    ]);
    await expect(
      change({ kind: "redo", version: undone.passage.version }),
    ).resolves.toMatchObject({ kind: "unchanged" });
  });
});

describe("a change to the places in a passage", () => {
  // Postgres can let waiting writes through in any order, so this checks only
  // what holds in every order. together are the texts that must stay side by
  // side.
  test.for<{
    readonly name: string;
    readonly change: (id: TaskId) => TaskChange;
    readonly together: readonly string[];
  }>([
    {
      name: "a new order",
      change: (id: TaskId) => ({ kind: "place", id }),
      together: ["Buy a Portuguese phrasebook"],
    },
    {
      name: "a split",
      change: (id: TaskId) => ({
        kind: "split",
        id,
        texts: ["One", "Two", "Three"],
      }),
      together: ["One", "Two", "Three"],
    },
  ])(
    "gives each task a place of its own beside adds: $name",
    async ({ change, together }) => {
      const { owner, origin, tasks, task } = await twoGrimoires();
      function write(body: TaskChange): Promise<unknown> {
        return writePassageContents(owner.id, origin.id, tasks.id, body);
      }

      await inTurn(
        (tx) => lockGrimoire(tx, origin.id),
        () => write({ kind: "add", text: "Mix" }),
        () => write({ kind: "add", text: "Proof" }),
        () => write(change(task.id)),
      );

      const placed = await tasksOf(tasks);
      const texts = placed.map(({ text }) => text);
      const start = texts.indexOf(together[0] ?? "");

      expect(texts).toHaveLength(together.length + 2);
      expect(new Set(texts)).toStrictEqual(
        new Set([...together, "Mix", "Proof"]),
      );
      expect(texts.slice(start, start + together.length)).toStrictEqual(
        together,
      );
      expect(placed.map(({ position }) => position)).toStrictEqual([
        ...texts.keys(),
      ]);
    },
  );
});
