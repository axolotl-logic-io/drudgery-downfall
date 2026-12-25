import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { savedChange, threeTasks } from "./task-changes-test-kit.ts";

describe("undoing an edit", () => {
  test("gives back the text and the cadence", async () => {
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

    await expect(
      kit.change({ kind: "undo", version: edited.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      kit.change({ kind: "undo", version: undone.version }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });

  const edit = { text: "Proof overnight", cadence: "weekly" } as const;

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
      name: "its cadence has changed",
      change: (id: TaskId) => ({
        kind: "edit",
        id,
        ...edit,
        cadence: "monthly",
      }),
    },
    {
      name: "it no longer repeats",
      change: (id: TaskId) => ({ kind: "edit", id, ...edit, cadence: null }),
    },
    {
      name: "it is checked off",
      change: (id: TaskId) => ({ kind: "check", id, checkedOff: true }),
    },
  ])("is refused once $name", async ({ change }) => {
    const kit = await threeTasks();
    const { id } = kit.proof;
    const edited = await savedChange(kit, { kind: "edit", id, ...edit });
    const { tasks } = await savedChange(kit, change(id));

    await expect(
      kit.change({ kind: "undo", version: edited.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      readTasksNow(kit.owner.id, kit.grimoire.id, kit.passageId),
    ).resolves.toStrictEqual(tasks);
  });

  test("is refused once the task is in another passage", async () => {
    const kit = await threeTasks();
    const { owner, grimoire, mix } = kit;
    const { ideas } = await startingPassages(owner.id, grimoire.id);
    const edited = await savedChange(kit, {
      kind: "edit",
      id: mix.id,
      text: "Knead",
    });
    await savedChange(kit, {
      kind: "move",
      id: mix.id,
      destination: ideas.id,
    });

    await expect(
      kit.change({ kind: "undo", version: edited.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      readTasksNow(owner.id, grimoire.id, ideas.id),
    ).resolves.toMatchObject([{ id: mix.id, text: "Knead" }]);
  });

  test("goes on once other tasks have changed and the order is new", async () => {
    const kit = await threeTasks();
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

  test("goes on once the period of the task's check-off has passed", async () => {
    const kit = await threeTasks();
    const { owner, proof } = kit;
    // Today's date in the first zone is always later than in the second.
    async function setTimeZone(timeZone: string): Promise<void> {
      await getDb()
        .update(users)
        .set({ timeZone })
        .where(eq(users.id, owner.id));
    }
    await setTimeZone("Pacific/Kiritimati");
    await savedChange(kit, { kind: "check", id: proof.id, checkedOff: true });
    const edited = await savedChange(kit, {
      kind: "edit",
      id: proof.id,
      text: "Proof overnight",
    });

    expect(edited.tasks[1]).toMatchObject({ checkedOff: true });

    await setTimeZone("Etc/GMT+12");
    const undone = await savedChange(kit, {
      kind: "undo",
      version: edited.version,
    });

    expect(undone.tasks[1]).toMatchObject({ text: "Proof", checkedOff: false });
  });
});
