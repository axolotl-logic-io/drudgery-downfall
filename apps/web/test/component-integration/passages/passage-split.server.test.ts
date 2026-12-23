// Splitting a task, against the database:
// a split replaces a task with its parts in its place, and Undo puts the task
// back.

import { describe, expect, test } from "vitest";
import {
  addInvitee,
  addRemovedMember,
  sharedGrimoire,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

describe("passage split", () => {
  test("a split puts a task's parts in its place, and Undo and Redo reverse and repeat it", async () => {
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

    const version = saved.passage?.version;
    requireTestCondition(version !== undefined, "Missing change version");

    const undone = await writeAndReadPassage(owner.id, grimoire.id, passageId, {
      kind: "undo",
      version,
    });

    expect(undone.passage?.tasks.map(({ text }) => text)).toStrictEqual([
      "Mix",
      "Shop for flour and yeast",
      "Bake",
    ]);

    const redoVersion = undone.passage?.version;
    requireTestCondition(redoVersion !== undefined, "Missing redo version");
    const redone = await writeAndReadPassage(owner.id, grimoire.id, passageId, {
      kind: "redo",
      version: redoVersion,
    });

    expect(redone.passage?.tasks).toStrictEqual(saved.passage?.tasks);
    expect((await readExperience(member.id)).counts.adding).toBe(2);
  });

  test("a split can't be undone once one of its parts has changed", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const { tasks } = await startingPassages(owner.id, grimoire.id);
    const passageId = tasks.id;
    await writeAndReadPassage(owner.id, grimoire.id, passageId, {
      kind: "add",
      text: "Wash and dry",
    });
    const [wash] = await readTasksNow(owner.id, grimoire.id, passageId);
    requireTestCondition(wash !== undefined, "Missing task");
    const saved = await writeAndReadPassage(owner.id, grimoire.id, passageId, {
      kind: "split",
      id: wash.id,
      texts: ["Wash", "Dry"],
    });
    const dry = saved.passage?.tasks[1];
    const version = saved.passage?.version;
    requireTestCondition(
      dry !== undefined && version !== undefined,
      "Missing split",
    );
    await writeAndReadPassage(owner.id, grimoire.id, passageId, {
      kind: "check",
      id: dry.id,
      checkedOff: true,
    });

    expect(
      (
        await writeAndReadPassage(owner.id, grimoire.id, passageId, {
          kind: "undo",
          version,
        })
      ).kind,
    ).toBe("unchanged");
    expect(
      (await readTasksNow(owner.id, grimoire.id, passageId)).map(
        ({ text }) => text,
      ),
    ).toStrictEqual(["Wash", "Dry"]);
  });
});
