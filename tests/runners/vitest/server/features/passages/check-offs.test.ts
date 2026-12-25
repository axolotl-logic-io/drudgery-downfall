import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  fromHome,
  fromPassage,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkedByMember,
  checkOffsIn,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/util/shared/local-date.ts";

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
    const { owner, member, grimoire } = shared;
    const yesterday = { date: localDate(daysFromNow(-1), "UTC") };

    await fromHome(owner, shared, true, yesterday);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([
      { by: owner.id, healed: member.id },
    ]);

    await fromHome(member, shared, false, yesterday);

    await expect(checkOffsIn(grimoire)).resolves.toStrictEqual([]);
  });

  test("heals no one else when the task does not repeat", async () => {
    const shared = await sharedTask();
    const { member, grimoire, passageId, stretch } = shared;
    await writePassageContents(member.id, grimoire.id, passageId, {
      kind: "edit",
      id: stretch.id,
      text: stretch.text,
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
    const { owner, member, grimoire, passageId, stretch } = shared;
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
    ).resolves.toMatchObject([{ id: stretch.id, checkedOff: done }]);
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
    const { member, grimoire, stretch } = shared;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lock(tx, shared);
          await startWrites();
          await lockGrimoire(tx, grimoire.id, { noWait: true });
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
