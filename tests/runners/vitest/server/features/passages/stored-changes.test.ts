import { describe, expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { onceA } from "#tests/shared/test-database/data-test-kit.ts";
import { TASK_ID, type TaskChange } from "@/domain/features/passages/task.ts";
import {
  type StoredChangesKit,
  type StoredTask,
  storedChangesKit,
} from "./stored-changes-test-kit.ts";

const SAVED_TIME = expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u);

describe("a change stores the keys that other releases read", () => {
  async function changed(
    kit: StoredChangesKit,
    body: (id: StoredTask["id"]) => TaskChange,
  ): Promise<{
    readonly stored: unknown;
    readonly before: StoredTask;
    readonly after: readonly StoredTask[];
  }> {
    await kit.change({ kind: "add", text: "Mix", schedule: onceA("weekly") });
    const [before] = await kit.savedTasks();
    requireTestCondition(before !== undefined, "Missing task");
    const version = await kit.change(body(before.id));
    return {
      stored: await kit.storedChange(version),
      before,
      after: await kit.savedTasks(),
    };
  }

  test("for an add", async () => {
    const kit = await storedChangesKit("habits");
    const version = await kit.change({
      kind: "add",
      text: "Mix",
      schedule: onceA("weekly"),
    });

    await expect(kit.storedChange(version)).resolves.toStrictEqual({
      kind: "add",
      after: {
        ...kit.storedTask(0, "Mix"),
        id: expect.any(String),
        recurring: true,
        cadence: "weekly",
        createdAt: SAVED_TIME,
        recurringSince: SAVED_TIME,
      },
    });
  });

  test("for an edit", async () => {
    const { stored, before, after } = await changed(await storedChangesKit("habits"), (id) => ({
      kind: "edit",
      id: TASK_ID.parse(id),
      text: "Knead",
      schedule: onceA("monthly"),
    }));

    expect(stored).toStrictEqual({ kind: "edit", before, after: after[0] });
  });

  test("for a split", async () => {
    const { stored, before, after } = await changed(await storedChangesKit("habits"), (id) => ({
      kind: "split",
      id: TASK_ID.parse(id),
      texts: ["Weigh", "Sift", "Stir"],
    }));

    expect(after.map(({ text }) => text)).toStrictEqual(["Weigh", "Sift", "Stir"]);
    expect(stored).toStrictEqual({
      kind: "split",
      before,
      after: after[0],
      added: after.slice(1),
    });
  });

  test("for a removal", async () => {
    const kit = await storedChangesKit("habits");
    const { stored, before } = await changed(kit, (id) => ({
      kind: "remove",
      id: TASK_ID.parse(id),
    }));

    expect(stored).toStrictEqual({ kind: "remove", before });
  });

  test("for a check-off and an uncheck", async () => {
    const kit = await storedChangesKit("habits");
    const { owner, goal } = kit;
    const { stored, before, after } = await changed(kit, (id) => ({
      kind: "check",
      id: TASK_ID.parse(id),
      checkedOff: true,
    }));
    const checkOff = {
      id: expect.any(String),
      userId: owner.id,
      goalId: goal.id,
      event: "checking-off",
      source: "1",
      gainedAt: SAVED_TIME,
      recordedAt: SAVED_TIME,
      checkOffCadence: "weekly",
      earnedGoalId: null,
      earnedSource: null,
      checkOffDay: null,
      gold: expect.any(Number),
      skirmishId: null,
      recipients: [],
    };

    expect(stored).toStrictEqual({
      kind: "check",
      before,
      after: after[0],
      checkOffAfter: checkOff,
    });

    const unchecked = await kit.change({
      kind: "check",
      id: TASK_ID.parse(before.id),
      checkedOff: false,
    });

    await expect(kit.storedChange(unchecked)).resolves.toStrictEqual({
      kind: "check",
      before: { ...after[0], checkedOff: true },
      after: { ...before, checkedOff: true },
      checkOff,
    });
  });

  test("for a task that Quick Add adds checked off", async () => {
    const kit = await storedChangesKit();
    const version = await kit.change({
      kind: "quick-add",
      text: "Mix",
      checkedOff: true,
    });
    const [after] = await kit.savedTasks();
    const before = { ...after, checkedOff: false, checkedOffOn: null };

    await expect(kit.storedChange(version - 1)).resolves.toStrictEqual({
      kind: "add",
      after: before,
    });
    await expect(kit.storedChange(version)).resolves.toStrictEqual({
      kind: "check",
      before,
      after,
      checkOffAfter: {
        id: expect.any(String),
        userId: kit.owner.id,
        goalId: kit.goal.id,
        event: "checking-off",
        source: "1",
        gainedAt: SAVED_TIME,
        recordedAt: SAVED_TIME,
        checkOffCadence: null,
        earnedGoalId: null,
        earnedSource: null,
        checkOffDay: null,
        gold: expect.any(Number),
        skirmishId: null,
        recipients: [],
      },
    });
  });
});
