import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  addInvitee,
  addRemovedMember,
  sharedGrimoire,
} from "#tests/shared/stored-members-test-kit.ts";
import {
  testData,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import { tasksOf } from "./relocation-test-kit.ts";
import { savedChange, threeTasks } from "./task-changes-test-kit.ts";

describe("splitting a task", () => {
  test("puts its parts in its place, for the people who can change its passage", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const [pending, removed] = await Promise.all([testUser(), testUser()]);
    await addInvitee(owner, grimoire.id, pending);
    await addRemovedMember(owner, grimoire.id, removed);
    const { tasks } = await startingPassages(owner.id, grimoire.id);
    const passageId = tasks.id;
    const data = testData(owner);
    const mix = await data.task(grimoire, "Mix");
    const shop = await data.task(
      grimoire,
      "Shop for flour and yeast",
      "weekly",
    );
    const bake = await data.task(grimoire, "Bake");
    const split = {
      kind: "split" as const,
      id: shop.id,
      texts: ["Shop for flour", "Shop for yeast", "Shop for salt"],
    };
    const outsiders = await Promise.all(
      [pending, removed].map((outsider) =>
        writeAndReadPassage(outsider.id, grimoire.id, passageId, split),
      ),
    );

    expect(outsiders.map(({ kind }) => kind)).toStrictEqual([
      "missing",
      "missing",
    ]);

    const saved = await writeAndReadPassage(
      member.id,
      grimoire.id,
      passageId,
      split,
    );

    // The first part keeps the task, and the rest follow it with new numbers,
    // repeating as it does.
    expect(saved.passage?.tasks).toMatchObject([
      { id: mix.id, text: "Mix" },
      { id: shop.id, text: "Shop for flour", taskNumber: shop.taskNumber },
      { text: "Shop for yeast", taskNumber: 4, recurring: true },
      { text: "Shop for salt", taskNumber: 5, cadence: "weekly" },
      { id: bake.id, text: "Bake" },
    ]);
    await expect(tasksOf({ id: passageId })).resolves.toMatchObject([
      { recurringSince: null },
      { recurringSince: expect.any(Date) },
      { recurringSince: expect.any(Date) },
      { recurringSince: expect.any(Date) },
      { recurringSince: null },
    ]);
    expect((await readExperience(member.id)).counts.adding).toBe(2);
  });
});

describe("splitting into a text that is taken", () => {
  test("is refused when another task of the passage has it", async () => {
    const kit = await threeTasks();
    const { owner, mix, proof, bake } = kit;

    await expect(
      kit.change({ kind: "split", id: mix.id, texts: ["Weigh", "bake"] }),
    ).resolves.toStrictEqual({
      kind: "duplicate",
      text: "Bake",
      checkedOff: false,
    });
    await expect(
      readTasksNow(owner.id, kit.grimoire.id, kit.passageId),
    ).resolves.toStrictEqual([mix, proof, bake]);
  });

  test("is refused when two parts share it", async () => {
    const kit = await threeTasks();

    await expect(
      kit.change({ kind: "split", id: kit.mix.id, texts: ["Weigh", "WEIGH"] }),
    ).resolves.toStrictEqual({ kind: "equal-parts" });
  });

  test("saves a part with the text of the task it replaces", async () => {
    const kit = await threeTasks();
    const { tasks } = await savedChange(kit, {
      kind: "split",
      id: kit.mix.id,
      texts: ["Weigh", "Mix"],
    });

    expect(tasks.map(({ text }) => text)).toStrictEqual([
      "Weigh",
      "Mix",
      "Proof",
      "Bake",
    ]);
  });
});

describe("undoing a split", () => {
  test("gives the task its text back and removes the other parts", async () => {
    const kit = await threeTasks();
    const { owner, mix } = kit;
    const before = await readTasksNow(owner.id, kit.grimoire.id, kit.passageId);
    const split = await savedChange(kit, {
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

    const { adding } = (await readExperience(owner.id)).counts;
    const undone = await savedChange(kit, {
      kind: "undo",
      version: split.version,
    });

    expect(undone.tasks).toStrictEqual(before);

    expect((await readExperience(owner.id)).counts.adding).toBe(adding);
  });

  test("is refused while another task has the earlier text", async () => {
    const kit = await threeTasks();
    const split = await savedChange(kit, {
      kind: "split",
      id: kit.mix.id,
      texts: ["Weigh", "Sift"],
    });
    const { tasks } = await savedChange(kit, { kind: "add", text: "mix" });

    await expect(
      kit.change({ kind: "undo", version: split.version }),
    ).resolves.toStrictEqual({
      kind: "duplicate",
      text: "mix",
      checkedOff: false,
    });
    await expect(
      readTasksNow(kit.owner.id, kit.grimoire.id, kit.passageId),
    ).resolves.toStrictEqual(tasks);
  });

  test("goes on when a part kept the earlier text", async () => {
    const kit = await threeTasks();
    const split = await savedChange(kit, {
      kind: "split",
      id: kit.mix.id,
      texts: ["Weigh", "Mix"],
    });
    const undone = await savedChange(kit, {
      kind: "undo",
      version: split.version,
    });

    expect(undone.tasks).toStrictEqual([kit.mix, kit.proof, kit.bake]);
  });

  test.for([
    {
      name: "the first part has new text",
      part: 0,
      change: (id: TaskId) => ({ kind: "edit", id, text: "Measure" }) as const,
    },
    {
      name: "another part is checked off",
      part: 1,
      change: (id: TaskId) =>
        ({ kind: "check", id, checkedOff: true }) as const,
    },
  ])("is refused once $name", async ({ part, change }) => {
    const kit = await threeTasks();
    const split = await savedChange(kit, {
      kind: "split",
      id: kit.mix.id,
      texts: ["Weigh", "Sift"],
    });
    const changed = split.tasks[part];
    requireTestCondition(changed !== undefined, "Missing part");
    const { tasks } = await savedChange(kit, change(changed.id));

    await expect(
      kit.change({ kind: "undo", version: split.version }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      readTasksNow(kit.owner.id, kit.grimoire.id, kit.passageId),
    ).resolves.toStrictEqual(tasks);
  });
});
