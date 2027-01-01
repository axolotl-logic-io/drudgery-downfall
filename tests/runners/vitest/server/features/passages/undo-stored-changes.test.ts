import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";
import { type StoredTask, storedChangesKit } from "./stored-changes-test-kit.ts";

const REPEATING_SINCE = "2026-11-03T09:00:00.456Z";
const GAINED = "2026-11-04T10:00:00.789Z";
const RECORDED = "2026-11-05T11:00:00.012Z";

const USED = { change: null, undo: undefined };

function weekly(task: StoredTask): StoredTask {
  return {
    ...task,
    recurring: true,
    cadence: "weekly",
    recurringSince: REPEATING_SINCE,
  };
}

function checkedOff(task: StoredTask): StoredTask {
  return { ...task, checkedOff: true, checkedOffOn: "2026-11-05" };
}

describe("a change that another release stored", () => {
  test("is undone when it added a task", async () => {
    const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
    const mix = weekly(storedTask(0, "Mix"));
    await putTasks(mix);

    await expect(undoStored({ kind: "add", after: mix })).resolves.toStrictEqual(USED);
    await expect(savedTasks()).resolves.toStrictEqual([]);
  });

  test("is undone when it removed a task", async () => {
    const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
    const mix = weekly(storedTask(0, "Mix"));
    const bake = storedTask(1, "Bake");
    await putTasks({ ...bake, position: 0 });

    await expect(
      undoStored({ kind: "remove", before: mix, neighbour: bake.id }),
    ).resolves.toStrictEqual(USED);
    await expect(savedTasks()).resolves.toStrictEqual([mix, bake]);
  });

  test("is undone when it edited a task", async () => {
    const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
    const before = storedTask(0, "Mix");
    const after = weekly({ ...before, text: "Knead" });
    await putTasks(after);

    await expect(undoStored({ kind: "edit", before, after })).resolves.toStrictEqual(USED);
    await expect(savedTasks()).resolves.toStrictEqual([before]);
  });

  test("is undone when it holds the label that a task had", async () => {
    const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
    const before = storedTask(0, "Mix");
    const after = { ...before, text: "Knead" };
    await putTasks(after);

    await expect(
      undoStored({
        kind: "edit",
        before: { ...before, labelId: crypto.randomUUID() },
        after: { ...after, labelId: null },
      }),
    ).resolves.toStrictEqual(USED);
    await expect(savedTasks()).resolves.toStrictEqual([before]);
  });

  test("is undone when it split a task", async () => {
    const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
    const before = storedTask(0, "Weigh, sift and stir");
    const after = { ...before, text: "Weigh" };
    const added = [storedTask(1, "Sift"), storedTask(2, "Stir")];
    await putTasks(after, ...added);

    await expect(undoStored({ kind: "split", before, after, added })).resolves.toStrictEqual(USED);
    await expect(savedTasks()).resolves.toStrictEqual([before]);
  });

  test("takes back the check-off it gave", async () => {
    const { owner, goal, ...kit } = await storedChangesKit();
    const before = kit.storedTask(0, "Mix");
    const after = checkedOff(before);
    await kit.putTasks(after);
    const checkOff = {
      id: crypto.randomUUID(),
      userId: owner.id,
      goalId: goal.id,
      event: "checking-off",
      source: "1",
      gainedAt: GAINED,
      recordedAt: RECORDED,
      checkOffCadence: null,
      earnedGoalId: null,
      earnedSource: null,
      checkOffDay: null,
      recipients: [],
    };
    await getDb().insert(events).values({
      id: checkOff.id,
      userId: owner.id,
      goalId: goal.id,
      event: "checking-off",
      source: "1",
    });

    await expect(
      kit.undoStored({ kind: "check", before, after, checkOffAfter: checkOff }),
    ).resolves.toStrictEqual(USED);
    await expect(kit.savedTasks()).resolves.toStrictEqual([before]);
    await expect(
      getDb().select().from(events).where(eq(events.id, checkOff.id)),
    ).resolves.toStrictEqual([]);
  });

  test("gives back the check-off it took, with where it was earned and whom it healed", async () => {
    const { owner, member, goal, ...kit } = await storedChangesKit();
    const earnedIn = await testData(owner).goal("Bakery");
    const after = weekly(kit.storedTask(0, "Mix"));
    const before = checkedOff(after);
    await kit.putTasks(after);
    const checkOff = {
      id: crypto.randomUUID(),
      userId: owner.id,
      goalId: goal.id,
      event: "checking-off",
      source: "1",
      gainedAt: GAINED,
      recordedAt: RECORDED,
      checkOffCadence: "weekly",
      earnedGoalId: earnedIn.id,
      earnedSource: "7",
      checkOffDay: "2026-11-04",
      recipients: [member.id],
    };

    await expect(kit.undoStored({ kind: "check", before, after, checkOff })).resolves.toStrictEqual(
      USED,
    );
    // A habit's row no longer says whether it is checked off.
    await expect(kit.savedTasks()).resolves.toStrictEqual([
      { ...before, checkedOff: false, checkedOffOn: null },
    ]);
    await expect(
      getDb()
        .select({
          by: events.userId,
          in: events.goalId,
          source: events.source,
          gainedAt: events.gainedAt,
          recordedAt: events.recordedAt,
          cadence: events.checkOffCadence,
          earnedIn: events.earnedGoalId,
          earnedSource: events.earnedSource,
          day: events.checkOffDay,
          healed: sharedHealing.userId,
        })
        .from(events)
        .innerJoin(sharedHealing, eq(sharedHealing.eventId, events.id))
        .where(eq(events.id, checkOff.id)),
    ).resolves.toStrictEqual([
      {
        by: owner.id,
        in: goal.id,
        source: "1",
        gainedAt: new Date(GAINED),
        recordedAt: new Date(RECORDED),
        cadence: "weekly",
        earnedIn: earnedIn.id,
        earnedSource: "7",
        day: "2026-11-04",
        healed: member.id,
      },
    ]);
  });

  test.for(["recurring", "move", "place"])(
    "can no longer be undone when its kind is %s",
    async (kind) => {
      const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
      const before = storedTask(0, "Mix");
      const after = { ...before, text: "Knead" };
      await putTasks(after);

      const errorLog = spyOnErrorLog();

      await expect(undoStored({ kind, before, after })).rejects.toThrow("The change was refused");
      expect(errorLog).not.toHaveBeenCalled();
      await expect(savedTasks()).resolves.toStrictEqual([after]);
    },
  );

  test("can't be undone when it calls a goal a quest and a passage a list", async () => {
    const { storedTask, putTasks, savedTasks, undoStored } = await storedChangesKit();
    const before = storedTask(0, "Mix");
    const after = { ...before, text: "Knead" };
    await putTasks(after);
    function oldNames({ goalId, passageId, ...task }: StoredTask): object {
      return { ...task, questId: goalId, listId: passageId };
    }

    const errorLog = spyOnErrorLog();

    await expect(
      undoStored({
        kind: "edit",
        before: oldNames(before),
        after: oldNames(after),
      }),
    ).rejects.toThrow("The change was refused");
    expect(errorLog.mock.calls).toStrictEqual([
      [
        "[app-error] unreadable-inverse in undoPassageChange",
        JSON.stringify({
          name: "Error",
          message: [
            "before.goalId: invalid_type",
            "before.passageId: invalid_type",
            "after.goalId: invalid_type",
            "after.passageId: invalid_type",
          ].join(", "),
        }),
      ],
    ]);
    await expect(savedTasks()).resolves.toStrictEqual([after]);
  });
});
