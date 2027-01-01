import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { fromHome, fromPassage } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  changeAsMember,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  testData,
  testEssay,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import {
  addEssay,
  changeEssay,
  moveEssay,
} from "@/server/features/essays/essay-settings-writes.ts";
import { pinGoal } from "@/server/features/goals/goal-pin-writes.ts";
import { renameLabel } from "@/server/features/passages/label-writes.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";
import { goalPins } from "@/server/shared/db/tables/goal-pins.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";

interface SharedParts extends SharedTask {
  readonly essay: EssayAddress;
  readonly label: Label;
}

async function rowsIn({ goal }: SharedTask): Promise<unknown> {
  const db = getDb();
  const tables: readonly (readonly unknown[])[] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.goalId, goal.id)),
    db.select().from(passages).where(eq(passages.goalId, goal.id)),
    db.select().from(events).where(eq(events.goalId, goal.id)),
    db.select().from(goalLabels).where(eq(goalLabels.goalId, goal.id)),
    db.select().from(goalPins).where(eq(goalPins.goalId, goal.id)),
  ]);
  return tables.map((rows) => rows.map((row) => JSON.stringify(row)).toSorted());
}

describe("a write that waits for the goal", () => {
  test.for([
    {
      write: "a check-off from its passage",
      start: (shared: SharedTask) => fromPassage(shared.member, shared, true),
      answer: { kind: "missing" },
    },
    {
      write: "a check-off from Home",
      start: (shared: SharedTask) => fromHome(shared.member, shared, true),
      answer: { kind: "missing" },
    },
    {
      write: "an add",
      start: (shared: SharedTask) => changeAsMember(shared, { kind: "add", text: "Run" }),
      answer: { kind: "missing" },
    },
    {
      write: "an edit",
      start: (shared: SharedTask) =>
        changeAsMember(shared, {
          kind: "edit",
          id: shared.stretch.id,
          text: "Run",
        }),
      answer: { kind: "missing" },
    },
    {
      write: "a split",
      start: (shared: SharedTask) =>
        changeAsMember(shared, {
          kind: "split",
          id: shared.stretch.id,
          texts: ["Run"],
        }),
      answer: { kind: "missing" },
    },
    {
      write: "a removal",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "remove", id: shared.stretch.id }),
      answer: { kind: "missing" },
    },
    {
      write: "a new place",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "place", id: shared.stretch.id }),
      answer: { kind: "missing" },
    },
    {
      write: "an Undo",
      start: (shared: SharedTask) => changeAsMember(shared, { kind: "undo", version: 1 }),
      answer: { kind: "missing" },
    },
    {
      write: "a new essay",
      start: ({ member, goal }: SharedTask) => addEssay(member.id, goal.id, { name: "Runs" }),
      answer: { kind: "missing" },
    },
    {
      write: "an essay's new name",
      start: ({ member, essay }: SharedParts) => changeEssay(member.id, essay, { name: "Runs" }),
      answer: { kind: "missing" },
    },
    {
      write: "an essay that moves to the member's own goal",
      start: async ({ member, essay }: SharedParts) => {
        const { id } = await testData(member).goal();
        return await moveEssay(member.id, essay, id);
      },
      answer: { kind: "missing" },
    },
    {
      write: "a label's new name",
      start: ({ member, goal, label }: SharedParts) =>
        renameLabel(member.id, { goalId: goal.id, labelId: label.id }, "Runs"),
      answer: { kind: "missing" },
    },
    {
      write: "a task that moves to the member's own goal",
      start: async (shared: SharedTask) => {
        const { id } = await testData(shared.member).goal();
        const own = await startingPassages(shared.member.id, id);
        return await changeAsMember(shared, {
          kind: "move",
          id: shared.stretch.id,
          destination: own.habits.id,
          destinationGoal: id,
        });
      },
      answer: { kind: "missing" },
    },
    {
      write: "a passage's pin",
      start: ({ member, goal, passageId }: SharedTask) =>
        pinPassage(member.id, goal.id, passageId, true),
      answer: { kind: "missing" },
    },
    {
      write: "a goal's pin",
      start: ({ member, goal }: SharedTask) => pinGoal(member.id, goal.id, true),
      answer: { kind: "missing" },
    },
  ])("saves nothing once its member is removed: $write", async ({ start, answer }) => {
    const task = await sharedTask();
    const essay = await testEssay(task.owner.id, task.goal.id, "Race notes");
    const { passage } = await writeAndReadPassage(task.owner.id, task.goal.id, task.tasksId, {
      kind: "add",
      text: "Buy shoes",
      label: "Races",
    });
    const label = passage?.tasks[0]?.label ?? undefined;
    requireTestCondition(label !== undefined, "Missing label");
    const shared = { ...task, essay, label };
    const before = await rowsIn(shared);

    await expect(
      writeOnceRemoved(shared.member.id, shared.goal.id, () => start(shared)),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: answer }]);
    await expect(rowsIn(shared)).resolves.toStrictEqual(before);
  });

  test("saves no tally's total once its member is removed", async () => {
    const { owner, member, goal } = await sharedTask();
    const { tallies: counts } = await startingPassages(owner.id, goal.id);
    const { passage } = await writeAndReadPassage(owner.id, goal.id, counts.id, {
      kind: "add",
      text: "Pages read",
    });
    const [tally] = passage?.tasks ?? [];
    requireTestCondition(tally !== undefined, "Missing tally");

    await expect(
      writeOnceRemoved(member.id, goal.id, () =>
        writeTallyDay(member.id, goal.id, {
          kind: "increment",
          id: tally.id,
          amount: "1",
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(
      getDb().select().from(tallyDays).where(eq(tallyDays.taskId, tally.id)),
    ).resolves.toStrictEqual([]);
  });
});
