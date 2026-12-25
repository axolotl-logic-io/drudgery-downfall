import { describe, expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  savedChange,
  taskChanges,
  threeTasks,
} from "./task-changes-test-kit.ts";

describe("undoing a removal", () => {
  test("puts the task back in its place with all it had", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;
    const checked = await savedChange(kit, {
      kind: "check",
      id: proof.id,
      checkedOff: true,
    });

    const removed = await savedChange(kit, { kind: "remove", id: proof.id });
    const undone = await savedChange(kit, {
      kind: "undo",
      version: removed.version,
    });

    expect(undone.tasks).toStrictEqual(checked.tasks);
    expect(undone.tasks.map(({ id }) => id)).toStrictEqual([
      mix.id,
      proof.id,
      bake.id,
    ]);
  });

  test("puts it back before the task that followed it, wherever that is now", async () => {
    const kit = await threeTasks();
    const { mix, proof, bake } = kit;
    const removed = await savedChange(kit, { kind: "remove", id: mix.id });
    await savedChange(kit, { kind: "place", id: proof.id });

    const undone = await savedChange(kit, {
      kind: "undo",
      version: removed.version,
    });

    expect(undone.tasks.map(({ id }) => id)).toStrictEqual([
      bake.id,
      mix.id,
      proof.id,
    ]);
  });

  test("is refused while another task has its text, and once it is back", async () => {
    const kit = await threeTasks();
    const removed = await savedChange(kit, { kind: "remove", id: kit.mix.id });
    const added = await savedChange(kit, { kind: "add", text: "mix" });
    const undo = { kind: "undo", version: removed.version } as const;

    await expect(kit.change(undo)).resolves.toStrictEqual({
      kind: "duplicate",
      text: "mix",
      checkedOff: false,
    });
    await expect(
      readTasksNow(kit.owner.id, kit.grimoire.id, kit.passageId),
    ).resolves.toStrictEqual(added.tasks);

    const mix = added.tasks.at(-1);
    requireTestCondition(mix !== undefined, "Missing task");
    await savedChange(kit, { kind: "remove", id: mix.id });

    expect((await savedChange(kit, undo)).tasks[0]?.id).toBe(kit.mix.id);
    await expect(kit.change(undo)).resolves.toStrictEqual({
      kind: "unchanged",
    });
  });

  test("keeps the changes made since", async () => {
    const { owner, grimoire, passageId, change } = await taskChanges();
    await change({ kind: "add", text: "Mix" });
    await change({ kind: "add", text: "Proof" });
    await change({ kind: "add", text: "Bake" });
    const [mix, proof, bake] = await readTasksNow(
      owner.id,
      grimoire.id,
      passageId,
    );
    requireTestCondition(
      mix !== undefined && proof !== undefined && bake !== undefined,
      "Missing tasks",
    );

    const removed = (await change({ kind: "remove", id: proof.id })).passage
      ?.version;
    const edited = (await change({ kind: "edit", id: mix.id, text: "Knead" }))
      .passage?.version;
    requireTestCondition(
      removed !== undefined && edited !== undefined,
      "Missing change version",
    );
    await change({ kind: "remove", id: bake.id });
    await change({ kind: "remove", id: mix.id });

    // Proof's old neighbour, Bake, is gone, so Proof goes back at the end.
    const restored = await change({ kind: "undo", version: removed });

    expect(restored.passage?.tasks).toMatchObject([
      { id: proof.id, text: "Proof", taskNumber: proof.taskNumber },
    ]);
    // Mix was removed after its edit, so undoing the edit leaves it removed.
    expect((await change({ kind: "undo", version: edited })).kind).toBe(
      "unchanged",
    );
  });
});
