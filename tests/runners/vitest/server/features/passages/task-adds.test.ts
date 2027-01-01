import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { inTurn, lockGoal } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  changeAsMember,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { onceA } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { savedChange, taskChanges, threeTasks } from "./task-changes-test-kit.ts";

describe("two adds to one passage", () => {
  test("take different places and task numbers", async () => {
    const shared = await sharedTask();
    const { goal, passageId } = shared;

    await expect(
      inTurn(
        (tx) => lockGoal(tx, goal.id),
        () => changeAsMember(shared, { kind: "add", text: "Run" }),
        () =>
          changeAsMember(shared, {
            kind: "add",
            text: "Swim",
            schedule: onceA("daily"),
          }),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved", version: 2 } },
      { value: { kind: "saved", version: 3 } },
    ]);

    await expect(
      getDb()
        .select({
          text: tasks.text,
          position: tasks.position,
          number: tasks.taskNumber,
        })
        .from(tasks)
        .where(eq(tasks.passageId, passageId))
        .orderBy(tasks.position),
    ).resolves.toStrictEqual([
      { text: "Stretch", position: 0, number: 1 },
      { text: "Run", position: 1, number: 2 },
      { text: "Swim", position: 2, number: 3 },
    ]);
  });

  test("save one task when both have the same text", async () => {
    const shared = await sharedTask();

    await expect(
      inTurn(
        (tx) => lockGoal(tx, shared.goal.id),
        () => changeAsMember(shared, { kind: "add", text: "Run" }),
        () => changeAsMember(shared, { kind: "add", text: "run" }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "saved", version: 2 } },
      {
        status: "fulfilled",
        value: { kind: "duplicate", text: "Run", checkedOff: false },
      },
    ]);
  });
});

describe("adding a text that the passage has", () => {
  test.for([
    { name: "a one-off task", change: { kind: "add", text: "MIX" } },
    { name: "Quick Add", change: { kind: "quick-add", text: "mix" } },
    {
      name: "a checked-off task from Quick Add",
      change: { kind: "quick-add", text: "mix", checkedOff: true },
    },
  ] as const)("is refused for $name", async ({ change }) => {
    const kit = await threeTasks();
    const { owner, mix, proof, bake } = kit;
    await savedChange(kit, { kind: "check", id: mix.id, checkedOff: true });

    await expect(kit.change(change)).resolves.toStrictEqual({
      kind: "duplicate",
      text: "Mix",
      checkedOff: true,
    });
    await expect(readTasksNow(owner.id, kit.goal.id, kit.passageId)).resolves.toStrictEqual([
      { ...mix, checkedOff: true },
      proof,
      bake,
    ]);
  });

  test("is refused in a Tallies passage", async () => {
    const { owner, goal } = await taskChanges();
    const { tallies: counts } = await startingPassages(owner.id, goal.id);
    const add = { kind: "add", text: "Pages read" } as const;
    await writePassageContents(owner.id, goal.id, counts.id, add);

    await expect(writePassageContents(owner.id, goal.id, counts.id, add)).resolves.toStrictEqual({
      kind: "duplicate",
      text: "Pages read",
      checkedOff: false,
    });
  });
});

describe("undoing an add", () => {
  test("is refused once the task has changed", async () => {
    const kit = await threeTasks();
    const added = await savedChange(kit, { kind: "add", text: "Cool" });
    const cool = added.tasks.at(-1);
    requireTestCondition(cool !== undefined, "Missing task");
    await savedChange(kit, { kind: "check", id: cool.id, checkedOff: true });

    await expect(kit.change({ kind: "undo", version: added.version })).resolves.toStrictEqual({
      kind: "unchanged",
    });
  });

  test("removes the task", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;
    const added = await savedChange(kit, {
      kind: "add",
      text: "Cool",
    });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: added.version,
    });

    expect(undone.tasks).toStrictEqual([mix, proof, bake]);
  });
});
