import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockAccount,
  lockGoal,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { fromHome, fromPassage } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkOffsIn,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/shared/local-date.ts";

describe("a check-off by one member", () => {
  test.for([
    { from: "its goal", checkOff: fromPassage },
    { from: "Home", checkOff: fromHome },
  ])("from $from goes when another unchecks it", async ({ checkOff }) => {
    const shared = await sharedTask();

    await checkOff(shared.owner, shared, true);

    await expect(checkOffsIn(shared.goal)).resolves.toHaveLength(1);

    await checkOff(shared.member, shared, false);

    await expect(checkOffsIn(shared.goal)).resolves.toStrictEqual([]);
  });

  test("of an earlier period in Home goes when another unchecks it", async () => {
    const shared = await sharedTask();
    const { owner, member, goal } = shared;
    const yesterday = { date: localDate(daysFromNow(-1), "UTC") };

    await fromHome(owner, shared, true, yesterday);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual([{ by: owner.id, healed: member.id }]);

    await fromHome(member, shared, false, yesterday);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual([]);
  });

  test("heals no one else when the task does not repeat", async () => {
    const shared = await sharedTask();
    const { owner, member, goal } = shared;
    const task = await testData(owner).task(goal, "Buy a mat");

    await fromPassage(member, shared, true, task);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual([{ by: member.id, healed: null }]);
  });
});

describe("check-offs at the same time", () => {
  test("check a one-off task off once", async () => {
    const shared = await sharedTask();
    const { owner, member, goal } = shared;
    const task = await testData(owner).task(goal, "Buy a mat");

    await expect(
      inTurn(
        (tx) => lockGoal(tx, goal.id),
        () => fromPassage(owner, shared, true, task),
        () => fromPassage(member, shared, true, task),
      ),
    ).resolves.toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "unchanged" } },
    ]);
    await expect(checkOffsIn(goal)).resolves.toHaveLength(1);
  });

  test("each count for a habit, and taking one back takes one", async () => {
    const shared = await sharedTask();
    const { owner, member, goal, passageId, stretch } = shared;

    await inTurn(
      (tx) => lockGoal(tx, goal.id),
      () => fromPassage(owner, shared, true),
      () => fromPassage(member, shared, true),
      () => fromHome(member, shared, true),
    );

    await expect(checkOffsIn(goal)).resolves.toHaveLength(3);

    await inTurn(
      (tx) => lockGoal(tx, goal.id),
      () => fromPassage(owner, shared, false),
      () => fromHome(member, shared, false),
    );

    await expect(checkOffsIn(goal)).resolves.toHaveLength(1);
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { id: stretch.id, checkedOff: true, timesToday: 1 },
    ]);
  });
});

describe("a check-off that waits", () => {
  test.for([
    {
      row: "the member's account",
      lock: (tx: Transaction, { member }: SharedTask) => lockAccount(tx, member.id),
    },
    {
      row: "the goal",
      lock: (tx: Transaction, { goal }: SharedTask) => lockGoal(tx, goal.id),
    },
  ])("for $row holds nothing that comes after it", async ({ lock }) => {
    const shared = await sharedTask();
    const { member, goal, stretch } = shared;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lock(tx, shared);
          await startWrites();
          await lockGoal(tx, goal.id, { noWait: true });
          await tx
            .select()
            .from(tasks)
            .where(eq(tasks.id, stretch.id))
            .for("update", { noWait: true });
        },
        () => fromPassage(member, shared, true),
      ),
    ).resolves.toMatchObject([{ value: { kind: "saved" } }]);
  });
});
