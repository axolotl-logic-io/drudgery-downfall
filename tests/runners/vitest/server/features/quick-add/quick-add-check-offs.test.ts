import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { onceA, testData, writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { saveQuickAddAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { ownerWithGoal } from "./quick-add-test-kit.ts";

const AFTER_TWO_ADDS = 3;

describe("what Quick Add checks off", () => {
  test("a task added checked off goes first and counts as checked off, and Undo unchecks it", async () => {
    const { owner, goal, passageId } = await ownerWithGoal("Pottery");
    const { tallies: counts } = await startingPassages(owner.id, goal.id);
    await testData(owner).task(goal, "Buy glaze");

    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId,
        text: "Wedge the clay",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(goal.id, passageId, AFTER_TWO_ADDS));
    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId: counts.id,
        text: "Glazed pots",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(goal.id, counts.id, 1));

    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { text: "Wedge the clay", taskNumber: 2, checkedOff: true },
      { text: "Buy glaze", taskNumber: 1, checkedOff: false },
    ]);
    await expect(readTasksNow(owner.id, goal.id, counts.id)).resolves.toMatchObject([
      {
        text: "Glazed pots",
        taskNumber: null,
        checkedOff: false,
        createdAt: expect.any(Date),
      },
    ]);
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 3,
      "checking-off": 1,
    });

    await expect(
      writeAndReadPassage(owner.id, goal.id, passageId, {
        kind: "undo",
        version: AFTER_TWO_ADDS,
      }),
    ).resolves.toMatchObject({
      kind: "saved",
      passage: {
        tasks: [{ text: "Wedge the clay", checkedOff: false }, { text: "Buy glaze" }],
      },
    });
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 3,
    });
  });

  test("a habit can be added checked off, and Undo unchecks it", async () => {
    const { owner, goal } = await ownerWithGoal("Pottery");
    const { habits } = await startingPassages(owner.id, goal.id);
    const habit = {
      text: "Sweep the studio",
      recurring: true,
      cadence: "weekly",
      checkedOff: true,
    };

    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId: habits.id,
        text: habit.text,
        schedule: onceA("weekly"),
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(goal.id, habits.id, 2));
    await expect(readTasksNow(owner.id, goal.id, habits.id)).resolves.toMatchObject([habit]);
    await expect(
      getDb()
        .select({ cadence: events.checkOffCadence })
        .from(events)
        .where(and(eq(events.userId, owner.id), eq(events.event, "checking-off"))),
    ).resolves.toStrictEqual([{ cadence: "weekly" }]);

    await writeAndReadPassage(owner.id, goal.id, habits.id, { kind: "undo", version: 2 });

    await expect(readTasksNow(owner.id, goal.id, habits.id)).resolves.toMatchObject([
      { ...habit, checkedOff: false },
    ]);
  });

  test.for(["tasks", "tallies"] as const)("an aim is refused in %s", async (kind) => {
    const { owner, goal } = await ownerWithGoal("Pottery");
    const { [kind]: collection } = await startingPassages(owner.id, goal.id);

    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId: collection.id,
        text: "Glazed pots",
        schedule: onceA("daily"),
      }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(readTasksNow(owner.id, goal.id, collection.id)).resolves.toStrictEqual([]);
  });
});
