import { describe, expect, test } from "vitest";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { readTasksNow } from "../../../../../shared/test-database/page-reads-test-kit.ts";
import {
  savedChange,
  taskChanges,
  threeTasks,
} from "./task-changes-test-kit.ts";

describe("undoing an edit", () => {
  test("gives back the text and the cadence, and Redo sets them again", async () => {
    const kit = await threeTasks();
    const { mix, proof } = kit;
    const before = await readTasksNow(
      kit.owner.id,
      kit.grimoire.id,
      kit.passageId,
    );
    const edited = await savedChange(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      cadence: "weekly",
    });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: edited.version,
    });

    expect(undone.tasks).toStrictEqual(before);

    const redone = await savedChange(kit, {
      kind: "redo",
      version: undone.version,
    });

    expect(redone.tasks).toStrictEqual(edited.tasks);

    // Mix repeats for the first time, so its Undo stops it repeating.
    const repeating = await savedChange(kit, {
      kind: "edit",
      id: mix.id,
      text: mix.text,
      cadence: "monthly",
    });
    const stopped = await savedChange(kit, {
      kind: "undo",
      version: repeating.version,
    });

    expect(stopped.tasks).toStrictEqual(redone.tasks);
  });

  test("gives back only the text once the cadence has changed", async () => {
    const kit = await threeTasks();
    const { proof } = kit;
    const edited = await savedChange(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      cadence: "weekly",
    });
    await savedChange(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      cadence: "monthly",
    });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: edited.version,
    });

    expect(undone.tasks[1]).toMatchObject({
      text: "Proof",
      recurring: true,
      cadence: "monthly",
    });

    const redone = await savedChange(kit, {
      kind: "redo",
      version: undone.version,
    });

    expect(redone.tasks[1]).toMatchObject({
      text: "Proof overnight",
      cadence: "monthly",
    });
  });

  test("gives back only the cadence once the text has changed", async () => {
    const { owner, grimoire, change } = await taskChanges();
    const task = await testData(owner).task(grimoire, "Mix");
    const edited = await change({
      kind: "edit",
      id: task.id,
      text: "Mix dough",
      cadence: "weekly",
    });
    requireTestCondition(edited.kind === "saved", "Missing edit");

    const renamed = await change({
      kind: "edit",
      id: task.id,
      text: "Mix rye dough",
    });

    expect(renamed.passage?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: true, cadence: "weekly" },
    ]);

    const undone = await change({
      kind: "undo",
      version: edited.version,
    });
    requireTestCondition(undone.kind === "saved", "Missing Undo");

    expect(undone.passage?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: false },
    ]);

    const redone = await change({
      kind: "redo",
      version: undone.version,
    });

    expect(redone.passage?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: true, cadence: "weekly" },
    ]);
  });

  test("is refused when both have changed since", async () => {
    const kit = await threeTasks();
    const { mix } = kit;
    const edited = await savedChange(kit, {
      kind: "edit",
      id: mix.id,
      text: "Knead",
    });
    await savedChange(kit, { kind: "edit", id: mix.id, text: "Fold" });

    await expect(
      kit.change({ kind: "undo", version: edited.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
  });
});
