import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { Task } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { addDays } from "@/util/shared/local-date.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { taskIdentity } from "../../support/test-database/check-off-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import {
  checkOffsIn,
  fromHome,
  fromPassage,
  type SharedTask,
  sharedTask,
} from "./check-off-test-kit.ts";

// Checks the shared task off or unchecks it as its member, and answers the
// version that Undo takes.
async function checkedByMember(
  shared: SharedTask,
  isCheckedOff: boolean,
): Promise<number> {
  const written = await fromPassage(shared.member, shared, isCheckedOff);
  requireTestCondition("version" in written, "The check-off was not saved");
  return written.version;
}

// Reverses the change of the version as the quest's owner, and answers the
// next one.
async function reverse(
  { owner, quest, listId }: SharedTask,
  kind: "undo" | "redo",
  version: number,
): Promise<number> {
  const written = await writePassageContents(owner.id, quest.id, listId, {
    kind,
    version,
  });
  requireTestCondition(written.result === "saved", `The ${kind} was refused`);
  return written.version;
}

describe("a check-off by one member", () => {
  test.each([
    { from: "its passage", checkOff: fromPassage },
    { from: "Home", checkOff: fromHome },
  ])("from $from goes when another unchecks it", async ({ checkOff }) => {
    const shared = await sharedTask();

    await checkOff(shared.owner, shared, true);

    await expect(checkOffsIn(shared.quest)).resolves.toHaveLength(1);

    await checkOff(shared.member, shared, false);

    await expect(checkOffsIn(shared.quest)).resolves.toStrictEqual([]);
  });

  test("of an earlier period in Home goes when another unchecks it", async () => {
    const shared = await sharedTask();
    const { owner, member, quest, task, today } = shared;
    const change = {
      number: taskIdentity(task).number,
      date: addDays(today, -1),
    };

    await markTaskPeriod(owner.id, quest.id, { ...change, done: true });

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([
      { by: owner.id, healed: member.id },
    ]);

    await markTaskPeriod(member.id, quest.id, { ...change, done: false });

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([]);
  });
});

describe("another change to the passage", () => {
  test.each([
    {
      name: "an edit",
      change: ({ id }: Task) => ({ kind: "edit", id, text: "Run" }) as const,
      after: ["Run"],
      undone: ["Stretch"],
    },
    {
      name: "a removal",
      change: ({ id }: Task) => ({ kind: "remove", id }) as const,
      after: [],
      undone: ["Stretch"],
    },
    {
      name: "an add",
      change: () => ({ kind: "add", text: "Run" }) as const,
      after: ["Stretch", "Run"],
      undone: ["Stretch"],
    },
    {
      name: "an add of a repeating task",
      change: () => ({ kind: "add", text: "Run", cadence: "daily" }) as const,
      after: ["Stretch", "Run"],
      undone: ["Stretch"],
    },
    {
      // Undo takes back the check-off alone.
      name: "a Quick Add of a task checked off",
      change: () =>
        ({ kind: "quick-add", text: "Run", checkedOff: true }) as const,
      after: ["Run", "Stretch"],
      undone: ["Run", "Stretch"],
    },
  ])("$name is saved and undone", async ({ change, after, undone }) => {
    const shared = await sharedTask();
    const { member, quest, listId, task } = shared;
    async function texts(): Promise<string[]> {
      const items = await readTasksNow(member.id, quest.id, listId);
      return items.map(({ text }) => text);
    }

    await writePassageContents(member.id, quest.id, listId, change(task));

    await expect(texts()).resolves.toStrictEqual(after);

    const { tasks: latest } = await startingPassages(member.id, quest.id);
    await reverse(shared, "undo", latest.version);

    await expect(texts()).resolves.toStrictEqual(undone);
  });
});

describe("a check-off's healing", () => {
  test("goes to the others in the quest, and Undo and Redo give and take it back", async () => {
    const shared = await sharedTask();
    const { owner, member, quest } = shared;
    const healing = [{ by: member.id, healed: owner.id }];

    const checked = await checkedByMember(shared, true);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual(healing);

    const undone = await reverse(shared, "undo", checked);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([]);

    await reverse(shared, "redo", undone);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual(healing);

    const unchecked = await checkedByMember(shared, false);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([]);

    const restored = await reverse(shared, "undo", unchecked);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual(healing);

    await reverse(shared, "redo", restored);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([]);
  });

  // An older change saved the newest check-off on both of its sides.
  test("comes and goes with a change saved with an earlier check-off", async () => {
    const shared = await sharedTask();
    const { owner, member, quest, listId } = shared;
    const checked = await checkedByMember(shared, true);
    await getDb()
      .update(passageChanges)
      .set({
        inverse: sql`${passageChanges.inverse} || jsonb_build_object(
          'checkOff',
          ${passageChanges.inverse} -> 'checkOffAfter'
            || jsonb_build_object('id', gen_random_uuid())
        )`,
      })
      .where(
        and(
          eq(passageChanges.listId, listId),
          eq(passageChanges.version, checked),
        ),
      );

    const undone = await reverse(shared, "undo", checked);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([]);

    await reverse(shared, "redo", undone);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([
      { by: member.id, healed: owner.id },
    ]);
  });

  test("is not shared for a task that does not repeat", async () => {
    const shared = await sharedTask();
    const { member, quest, listId, task } = shared;
    await writePassageContents(member.id, quest.id, listId, {
      kind: "edit",
      id: task.id,
      text: task.text,
      cadence: null,
    });

    await checkedByMember(shared, true);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([
      { by: member.id, healed: null },
    ]);
  });
});
