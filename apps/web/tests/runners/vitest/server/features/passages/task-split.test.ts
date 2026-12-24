import { describe, expect, test } from "vitest";
import type { TaskId } from "@/domain/features/passages/task.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import {
  addInvitee,
  addRemovedMember,
  sharedGrimoire,
} from "../../../../../shared/stored-members-test-kit.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../../../../shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { readExperience } from "../../shared/experience-test-kit.ts";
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
    expect(
      (
        await writeAndReadPassage(member.id, grimoire.id, passageId, {
          ...split,
          texts: ["Shop for flour", " "],
        })
      ).kind,
    ).toBe("invalid-text");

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
    expect((await readExperience(member.id)).counts.adding).toBe(2);
  });
});

describe("undoing a split", () => {
  test("puts the same parts back with Redo, after the first and before the rest", async () => {
    const kit = await threeTasks();
    const { owner, mix, bake } = kit;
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

    const redone = await savedChange(kit, {
      kind: "redo",
      version: undone.version,
    });

    expect(redone.tasks).toStrictEqual(split.tasks);
    expect(redone.tasks.at(-1)?.id).toBe(bake.id);
    expect((await readExperience(owner.id)).counts.adding).toBe(adding);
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
