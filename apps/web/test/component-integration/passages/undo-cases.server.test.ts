// What Undo and Redo of a passage's changes put back, and when they refuse.
import { describe, expect, test } from "vitest";
import type { Task } from "@/domain/features/passages/task.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readTasksNow } from "../../support/test-database/page-reads-test-kit.ts";
import { taskChanges } from "./task-changes-test-kit.ts";

type Changes = Awaited<ReturnType<typeof taskChanges>>;
type Change = Parameters<Changes["change"]>[0];

// Saves the change, and answers its version with the passage's tasks.
async function save(
  { change }: Pick<Changes, "change">,
  body: Change,
): Promise<{ readonly version: number; readonly tasks: readonly Task[] }> {
  const { passage, kind } = await change(body);
  if (passage === undefined) {
    throw new Error(`The ${body.kind} answered ${kind}`);
  }
  return passage;
}

// A passage with Mix, Proof and Bake.
async function threeTasks(): Promise<
  Changes & { readonly mix: Task; readonly proof: Task; readonly bake: Task }
> {
  const changes = await taskChanges();
  await save(changes, { kind: "add", text: "Mix" });
  await save(changes, { kind: "add", text: "Proof", cadence: "daily" });
  const added = await save(changes, { kind: "add", text: "Bake" });
  const [mix, proof, bake] = added.tasks;
  requireTestCondition(
    mix !== undefined && proof !== undefined && bake !== undefined,
    "Missing tasks",
  );
  return { ...changes, mix, proof, bake };
}

describe("undoing a removal", () => {
  test("puts the task back in its place with all it had, and Redo removes it again", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;
    const checked = await save(kit, {
      kind: "check",
      id: proof.id,
      checkedOff: true,
    });

    const removed = await save(kit, { kind: "remove", id: proof.id });
    const undone = await save(kit, { kind: "undo", version: removed.version });

    expect(undone.tasks).toStrictEqual(checked.tasks);
    expect(undone.tasks.map(({ id }) => id)).toStrictEqual([
      mix.id,
      proof.id,
      bake.id,
    ]);

    const redone = await save(kit, { kind: "redo", version: undone.version });

    expect(redone.tasks.map(({ id }) => id)).toStrictEqual([mix.id, bake.id]);

    const undoneAgain = await save(kit, {
      kind: "undo",
      version: redone.version,
    });

    expect(undoneAgain.tasks).toStrictEqual(checked.tasks);
  });

  test("puts it back before the task that followed it, wherever that is now", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;
    const removed = await save(kit, { kind: "remove", id: mix.id });
    await save(kit, { kind: "place", id: proof.id });

    const undone = await save(kit, { kind: "undo", version: removed.version });

    expect(undone.tasks.map(({ id }) => id)).toStrictEqual([
      bake.id,
      mix.id,
      proof.id,
    ]);
  });
});

describe("undoing an add", () => {
  test("is refused once the task has changed", async () => {
    const kit = await threeTasks();
    const added = await save(kit, { kind: "add", text: "Cool" });
    const cool = added.tasks.at(-1);
    requireTestCondition(cool !== undefined, "Missing task");
    await save(kit, { kind: "check", id: cool.id, checkedOff: true });

    await expect(
      kit.change({ kind: "undo", version: added.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
  });

  test("brings a repeating task back with Redo only while the grimoire is Active", async () => {
    const kit = await taskChanges();
    const { owner, grimoire } = kit;
    const added = await save(kit, {
      kind: "add",
      text: "Stretch",
      cadence: "daily",
    });
    const undone = await save(kit, { kind: "undo", version: added.version });
    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

    await expect(
      kit.change({ kind: "redo", version: undone.version }),
    ).resolves.toStrictEqual({ kind: "missing" });

    await changeGrimoireStatus(owner.id, grimoire.id, "active");
    const redone = await save(kit, { kind: "redo", version: undone.version });

    expect(redone.tasks).toStrictEqual(added.tasks);
  });
});

describe("undoing an edit", () => {
  test("gives back the text and the cadence, and Redo sets them again", async () => {
    const kit = await threeTasks();
    const { mix, proof } = kit;
    const before = await readTasksNow(
      kit.owner.id,
      kit.grimoire.id,
      kit.passageId,
    );
    const edited = await save(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      cadence: "weekly",
    });

    const undone = await save(kit, { kind: "undo", version: edited.version });

    expect(undone.tasks).toStrictEqual(before);

    const redone = await save(kit, { kind: "redo", version: undone.version });

    expect(redone.tasks).toStrictEqual(edited.tasks);

    // Mix repeats for the first time, so its Undo stops it repeating.
    const repeating = await save(kit, {
      kind: "edit",
      id: mix.id,
      text: mix.text,
      cadence: "monthly",
    });
    const stopped = await save(kit, {
      kind: "undo",
      version: repeating.version,
    });

    expect(stopped.tasks).toStrictEqual(redone.tasks);
  });

  test("gives back only the text once the cadence has changed", async () => {
    const kit = await threeTasks();
    const { proof } = kit;
    const edited = await save(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      cadence: "weekly",
    });
    await save(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
      cadence: "monthly",
    });

    const undone = await save(kit, { kind: "undo", version: edited.version });

    expect(undone.tasks[1]).toMatchObject({
      text: "Proof",
      recurring: true,
      cadence: "monthly",
    });

    const redone = await save(kit, { kind: "redo", version: undone.version });

    expect(redone.tasks[1]).toMatchObject({
      text: "Proof overnight",
      cadence: "monthly",
    });
  });

  test("is refused when both have changed since", async () => {
    const kit = await threeTasks();
    const { mix } = kit;
    const edited = await save(kit, { kind: "edit", id: mix.id, text: "Knead" });
    await save(kit, { kind: "edit", id: mix.id, text: "Fold" });

    await expect(
      kit.change({ kind: "undo", version: edited.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
  });
});

describe("undoing a split", () => {
  test("puts the same parts back with Redo, after the first and before the rest", async () => {
    const kit = await threeTasks();
    const { mix, bake } = kit;
    const before = await readTasksNow(
      kit.owner.id,
      kit.grimoire.id,
      kit.passageId,
    );
    const split = await save(kit, {
      kind: "split",
      id: mix.id,
      texts: ["Weigh", "Sift", "Stir"],
    });

    expect(split.tasks.map(({ text }) => text)).toStrictEqual([
      "Weigh",
      "Sift",
      "Stir",
      "Proof",
      "Bake",
    ]);

    const undone = await save(kit, { kind: "undo", version: split.version });

    expect(undone.tasks).toStrictEqual(before);

    const redone = await save(kit, { kind: "redo", version: undone.version });

    expect(redone.tasks).toStrictEqual(split.tasks);
    expect(redone.tasks.at(-1)?.id).toBe(bake.id);
  });

  test("is refused once the first part has new text", async () => {
    const kit = await threeTasks();
    const { mix } = kit;
    const split = await save(kit, {
      kind: "split",
      id: mix.id,
      texts: ["Weigh", "Sift"],
    });
    const edited = await save(kit, {
      kind: "edit",
      id: mix.id,
      text: "Measure",
    });

    await expect(
      kit.change({ kind: "undo", version: split.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      readTasksNow(kit.owner.id, kit.grimoire.id, kit.passageId),
    ).resolves.toStrictEqual(edited.tasks);
  });
});
