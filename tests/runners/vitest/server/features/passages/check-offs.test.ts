import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  checkedByMember,
  checkOffsIn,
  fromHome,
  fromPassage,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { taskIdentity } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { addDays } from "@/util/shared/local-date.ts";

describe("a check-off by one member", () => {
  test.for([
    { from: "its passage", checkOff: fromPassage },
    { from: "Home", checkOff: fromHome },
  ])("from $from goes when another unchecks it", async ({ checkOff }) => {
    const shared = await sharedTask();

    await checkOff(shared.owner, shared, true);

    await expect(checkOffsIn(shared.grimoire)).resolves.toHaveLength(1);

    await checkOff(shared.member, shared, false);

    await expect(checkOffsIn(shared.grimoire)).resolves.toStrictEqual([]);
  });

  test("of an earlier period in Home goes when another unchecks it", async () => {
    const shared = await sharedTask();
    const { owner, member, grimoire, task, today } = shared;
    const change = {
      number: taskIdentity(task).number,
      date: addDays(today, -1),
    };

    await markTaskPeriod(owner.id, grimoire.id, { ...change, done: true });

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([
      { by: owner.id, healed: member.id },
    ]);

    await markTaskPeriod(member.id, grimoire.id, { ...change, done: false });

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);
  });

  test("heals no one else when the task does not repeat", async () => {
    const shared = await sharedTask();
    const { member, grimoire, passageId, task } = shared;
    await writePassageContents(member.id, grimoire.id, passageId, {
      kind: "edit",
      id: task.id,
      text: task.text,
      cadence: null,
    });

    await checkedByMember(shared, true);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([
      { by: member.id, healed: null },
    ]);
  });
});

describe("two check-offs of one task", () => {
  test.for([
    { done: true, by: "checked", version: 2, left: 1 },
    { done: false, by: "unchecked", version: 3, left: 0 },
  ])("leave it $by once", async ({ done, version, left }) => {
    const shared = await sharedTask();
    const { owner, member, grimoire, passageId, task } = shared;
    // A new task is already unchecked, so only the uncheck case saves this.
    await fromPassage(owner, shared, !done);

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () => fromPassage(owner, shared, done),
        () => fromPassage(member, shared, done),
        () => fromHome(member, shared, done),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "saved", version } },
      { status: "fulfilled", value: { kind: "unchanged" } },
      { status: "fulfilled", value: { kind: "saved" } },
    ]);

    await expect(checkOffsIn(grimoire)).resolves.toHaveLength(left);
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ id: task.id, checkedOff: done }]);
  });
});

describe("a check-off that waits", () => {
  test.for([
    {
      row: "the member's account",
      lock: (tx: Transaction, { member }: SharedTask) =>
        lockAccount(tx, member.id),
    },
    {
      row: "the grimoire",
      lock: (tx: Transaction, { grimoire }: SharedTask) =>
        lockGrimoire(tx, grimoire.id),
    },
  ])("for $row holds nothing that comes after it", async ({ lock }) => {
    const shared = await sharedTask();
    const { member, grimoire, task } = shared;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lock(tx, shared);
          await startWrites();
          await lockGrimoire(tx, grimoire.id, { noWait: true });
          await tx
            .select()
            .from(tasks)
            .where(eq(tasks.id, task.id))
            .for("update", { noWait: true });
        },
        () => fromPassage(member, shared, true),
      ),
    ).resolves.toMatchObject([{ value: { kind: "saved" } }]);
  });

  test("lets the grimoire's owner delete their account", async () => {
    const shared = await sharedTask();
    const { owner, member } = shared;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockAccount(tx, owner.id);
          await startWrites();
          await tx.delete(users).where(eq(users.id, owner.id));
        },
        () => fromPassage(member, shared, true),
      ),
    ).resolves.toMatchObject([{ value: { kind: "missing" } }]);
  });
});
