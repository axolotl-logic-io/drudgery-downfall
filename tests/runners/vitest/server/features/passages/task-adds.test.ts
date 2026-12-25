import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  changeAsMember,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { savedChange, threeTasks } from "./task-changes-test-kit.ts";

describe("two adds to one passage", () => {
  test("take different places and task numbers", async () => {
    const shared = await sharedTask();
    const { grimoire, passageId } = shared;

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () => changeAsMember(shared, { kind: "add", text: "Run" }),
        () =>
          changeAsMember(shared, {
            kind: "add",
            text: "Swim",
            cadence: "daily",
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
});

describe("undoing an add", () => {
  test("is refused once the task has changed", async () => {
    const kit = await threeTasks();
    const added = await savedChange(kit, { kind: "add", text: "Cool" });
    const cool = added.tasks.at(-1);
    requireTestCondition(cool !== undefined, "Missing task");
    await savedChange(kit, { kind: "check", id: cool.id, checkedOff: true });

    await expect(
      kit.change({ kind: "undo", version: added.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
  });

  test("removes the task", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;
    const added = await savedChange(kit, {
      kind: "add",
      text: "Cool",
      cadence: "daily",
    });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: added.version,
    });

    expect(undone.tasks).toStrictEqual([mix, proof, bake]);
  });
});
