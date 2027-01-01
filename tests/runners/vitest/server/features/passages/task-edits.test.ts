import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { onceA } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { savedChange, threeTasks } from "./task-changes-test-kit.ts";

describe("editing a task to a text that is taken", () => {
  test("is refused, whatever the letter case", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;

    await expect(kit.change({ kind: "edit", id: mix.id, text: "bake" })).resolves.toStrictEqual({
      kind: "duplicate",
      text: "Bake",
      checkedOff: false,
    });
    await expect(readTasksNow(kit.owner.id, kit.goal.id, kit.passageId)).resolves.toStrictEqual([
      mix,
      proof,
      bake,
    ]);
  });

  test("saves a new letter case of the task's own text", async () => {
    const kit = await threeTasks();
    const saved = await savedChange(kit, {
      kind: "edit",
      id: kit.mix.id,
      text: "MIX",
    });

    expect(saved.tasks[0]).toMatchObject({ id: kit.mix.id, text: "MIX" });
  });

  test("saves the cadence of a task whose text another one already has", async () => {
    const kit = await threeTasks("habits");
    const { mix, bake } = kit;
    await getDb().update(tasks).set({ text: "Mix" }).where(eq(tasks.id, bake.id));
    const saved = await savedChange(kit, {
      kind: "edit",
      id: mix.id,
      text: "Mix",
      schedule: onceA("weekly"),
    });

    expect(saved.tasks[0]).toMatchObject({ id: mix.id, cadence: "weekly" });
  });
});

describe("undoing an edit", () => {
  test("gives back the text and the cadence", async () => {
    const kit = await threeTasks("habits");
    const { mix, proof } = kit;
    const before = await readTasksNow(kit.owner.id, kit.goal.id, kit.passageId);
    const edited = await savedChange(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      schedule: onceA("weekly"),
    });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: edited.version,
    });

    expect(undone.tasks).toStrictEqual(before);

    const repeating = await savedChange(kit, {
      kind: "edit",
      id: mix.id,
      text: mix.text,
      schedule: onceA("monthly"),
    });
    const stopped = await savedChange(kit, {
      kind: "undo",
      version: repeating.version,
    });

    expect(stopped.tasks).toStrictEqual(before);
  });

  test("works once and can't be undone", async () => {
    const kit = await threeTasks();
    const edited = await savedChange(kit, {
      kind: "edit",
      id: kit.mix.id,
      text: "Knead",
    });
    const undone = await savedChange(kit, {
      kind: "undo",
      version: edited.version,
    });

    await expect(kit.change({ kind: "undo", version: edited.version })).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(kit.change({ kind: "undo", version: undone.version })).resolves.toStrictEqual({
      kind: "missing",
    });
  });

  const edit = { text: "Proof overnight", schedule: onceA("weekly") } as const;

  test.for<{
    readonly name: string;
    readonly change: (id: TaskId) => TaskChange;
  }>([
    {
      name: "its text has changed",
      change: (id: TaskId) => ({
        kind: "edit",
        id,
        text: "Proof in the fridge",
      }),
    },
    {
      name: "its schedule has changed",
      change: (id: TaskId) => ({
        kind: "edit",
        id,
        ...edit,
        schedule: onceA("monthly"),
      }),
    },
  ])("is refused once $name", async ({ change }) => {
    const kit = await threeTasks("habits");
    const { id } = kit.proof;
    const edited = await savedChange(kit, { kind: "edit", id, ...edit });
    const changed = await savedChange(kit, change(id));

    await expect(kit.change({ kind: "undo", version: edited.version })).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(readTasksNow(kit.owner.id, kit.goal.id, kit.passageId)).resolves.toStrictEqual(
      changed.tasks,
    );
  });

  test("is refused once the task is in another collection", async () => {
    const kit = await threeTasks();
    const { owner, goal, mix } = kit;
    const { habits } = await startingPassages(owner.id, goal.id);
    const edited = await savedChange(kit, {
      kind: "edit",
      id: mix.id,
      text: "Knead",
    });
    await savedChange(kit, {
      kind: "move",
      id: mix.id,
      destination: habits.id,
    });

    await expect(kit.change({ kind: "undo", version: edited.version })).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(readTasksNow(owner.id, goal.id, habits.id)).resolves.toMatchObject([
      { id: mix.id, text: "Knead" },
    ]);
  });

  test("is refused while another task has the earlier text", async () => {
    const kit = await threeTasks();
    const edited = await savedChange(kit, {
      kind: "edit",
      id: kit.mix.id,
      text: "Knead",
    });
    const added = await savedChange(kit, { kind: "add", text: "mix" });
    const undo = { kind: "undo", version: edited.version } as const;

    await expect(kit.change(undo)).resolves.toStrictEqual({
      kind: "duplicate",
      text: "mix",
      checkedOff: false,
    });

    const mix = added.tasks.at(-1);
    requireTestCondition(mix !== undefined, "Missing task");
    await savedChange(kit, { kind: "remove", id: mix.id });

    expect((await savedChange(kit, undo)).tasks[0]?.text).toBe("Mix");
  });

  test("goes on once other tasks have changed and the order is new", async () => {
    const kit = await threeTasks("habits");
    const { mix, proof, bake } = kit;
    const edited = await savedChange(kit, {
      kind: "edit",
      id: proof.id,
      ...edit,
    });
    await savedChange(kit, { kind: "edit", id: bake.id, text: "Bake loaves" });
    await savedChange(kit, { kind: "place", id: mix.id });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: edited.version,
    });

    expect(undone.tasks).toMatchObject([
      { id: proof.id, text: "Proof", cadence: "daily" },
      { id: bake.id, text: "Bake loaves" },
      { id: mix.id, text: "Mix" },
    ]);
  });

  test("keeps a habit's check-off", async () => {
    const kit = await threeTasks("habits");
    const { id } = kit.proof;
    const edited = await savedChange(kit, { kind: "edit", id, text: "Proof overnight" });
    await savedChange(kit, { kind: "check", id, checkedOff: true });

    const undone = await savedChange(kit, { kind: "undo", version: edited.version });

    expect(undone.tasks[1]).toMatchObject({ text: "Proof", checkedOff: true });
  });

  test("is refused once a one-off task is checked off", async () => {
    const kit = await threeTasks();
    const { id } = kit.proof;
    const edited = await savedChange(kit, { kind: "edit", id, text: "Proof overnight" });
    await savedChange(kit, { kind: "check", id, checkedOff: true });

    await expect(kit.change({ kind: "undo", version: edited.version })).resolves.toStrictEqual({
      kind: "unchanged",
    });
  });
});
