import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  changeAsMember,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import {
  savedChange,
  taskChanges,
  threeTasks,
} from "./task-changes-test-kit.ts";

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

  test("brings a repeating task back with Redo only while the grimoire is Active", async () => {
    const kit = await taskChanges();
    const { owner, grimoire } = kit;
    const added = await savedChange(kit, {
      kind: "add",
      text: "Stretch",
      cadence: "daily",
    });
    const undone = await savedChange(kit, {
      kind: "undo",
      version: added.version,
    });
    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

    await expect(
      kit.change({ kind: "redo", version: undone.version }),
    ).resolves.toStrictEqual({ kind: "missing" });

    await changeGrimoireStatus(owner.id, grimoire.id, "active");
    const redone = await savedChange(kit, {
      kind: "redo",
      version: undone.version,
    });

    expect(redone.tasks).toStrictEqual(added.tasks);
  });

  test("can be redone until the passage changes again", async () => {
    const { owner, grimoire, passageId, change } = await taskChanges();

    const added = await change({ kind: "add", text: "Mix" });
    requireTestCondition(added.passage !== undefined, "Missing added task");
    const undone = await change({
      kind: "undo",
      version: added.passage.version,
    });
    requireTestCondition(undone.passage !== undefined, "Missing undone change");
    const redone = await change({
      kind: "redo",
      version: undone.passage.version,
    });
    requireTestCondition(redone.passage !== undefined, "Missing redone change");

    expect(redone.passage.tasks).toStrictEqual(added.passage.tasks);
    expect((await readExperience(owner.id)).counts.adding).toBe(1);

    const undoneAgain = await change({
      kind: "undo",
      version: redone.passage.version,
    });
    requireTestCondition(
      undoneAgain.passage !== undefined,
      "Missing second Undo",
    );
    await change({ kind: "add", text: "Bake" });

    expect(
      (await change({ kind: "redo", version: undoneAgain.passage.version }))
        .kind,
    ).toBe("unchanged");
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ text: "Bake" }]);
  });
});
