// Writes that meet in one quest: the later one waits for the earlier one's
// locks, and then acts on what it finds.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { incrementTally } from "@/server/features/tallies/tally-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import {
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { readTasksNow } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  changeAsMember,
  checkOffsIn,
  fromHome,
  fromPassage,
  type SharedTask,
  sharedTask,
} from "./check-off-test-kit.ts";

describe("two check-offs of one task", () => {
  test.each([
    { done: true, by: "checked", version: 2, left: 1 },
    { done: false, by: "unchecked", version: 3, left: 0 },
  ])("leave it $by once", async ({ done, version, left }) => {
    const shared = await sharedTask();
    const { owner, member, quest, listId, task } = shared;
    // A new task is already unchecked, so only the uncheck case saves this.
    await fromPassage(owner, shared, !done);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, quest.id);
          await startWrites();
        },
        () => fromPassage(owner, shared, done),
        () => fromPassage(member, shared, done),
        () => fromHome(member, shared, done),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { result: "saved", version } },
      { status: "fulfilled", value: { result: "unchanged" } },
      { status: "fulfilled", value: { result: "saved" } },
    ]);

    await expect(checkOffsIn(quest)).resolves.toHaveLength(left);
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([{ id: task.id, checkedOff: done }]);
  });
});

describe("two adds to one passage", () => {
  test("take different places and task numbers", async () => {
    const shared = await sharedTask();
    const { quest, listId } = shared;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, quest.id);
          await startWrites();
        },
        () => changeAsMember(shared, { kind: "add", text: "Run" }),
        () =>
          changeAsMember(shared, {
            kind: "add",
            text: "Swim",
            cadence: "daily",
          }),
      ),
    ).resolves.toMatchObject([
      { value: { result: "saved", version: 2 } },
      { value: { result: "saved", version: 3 } },
    ]);

    await expect(
      getDb()
        .select({
          text: tasks.text,
          position: tasks.position,
          number: tasks.taskNumber,
        })
        .from(tasks)
        .where(eq(tasks.listId, listId))
        .orderBy(tasks.position),
    ).resolves.toStrictEqual([
      { text: "Stretch", position: 0, number: 1 },
      { text: "Run", position: 1, number: 2 },
      { text: "Swim", position: 2, number: 3 },
    ]);
  });
});

describe("a check-off that waits", () => {
  test.each([
    {
      row: "the member's account",
      lock: (tx: Transaction, { member }: SharedTask) =>
        lockAccount(tx, member.id),
    },
    {
      row: "the quest",
      lock: (tx: Transaction, { quest }: SharedTask) =>
        lockGrimoire(tx, quest.id),
    },
  ])("for $row holds nothing that comes after it", async ({ lock }) => {
    const shared = await sharedTask();
    const { member, quest, task } = shared;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lock(tx, shared);
          await startWrites();
          await lockGrimoire(tx, quest.id, { noWait: true });
          await tx
            .select()
            .from(tasks)
            .where(eq(tasks.id, task.id))
            .for("update", { noWait: true });
        },
        () => fromPassage(member, shared, true),
      ),
    ).resolves.toMatchObject([{ value: { result: "saved" } }]);
  });

  test("lets the quest's owner delete their account", async () => {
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
    ).resolves.toMatchObject([{ value: { result: "missing" } }]);
  });
});

describe("a tally's first total of the day", () => {
  // The added tally locks the quest and then the passage's items. The total
  // locks its item, and then needs the quest to stay.
  test("is saved while another tally is added to its passage", async () => {
    const owner = await testUser();
    const quest = await testData(owner).quest("Novel");
    const list = await savePassage(owner.id, quest.id, {
      name: "Counts",
      type: "tally",
    });
    requireTestCondition(
      typeof list === "object" && "id" in list,
      "The tally list was not saved",
    );
    const added = await writeAndReadPassage(owner.id, quest.id, list.id, {
      kind: "add",
      text: "Words written",
    });
    const words = added.list?.tasks[0];
    requireTestCondition(words !== undefined, "The tally was not saved");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, quest.id);
          await startWrites();
        },
        () =>
          writePassageContents(owner.id, quest.id, list.id, {
            kind: "add",
            text: "Books read",
          }),
        () => incrementTally(owner.id, quest.id, { id: words.id, amount: "5" }),
      ),
    ).resolves.toMatchObject([
      { value: { result: "saved" } },
      { value: "saved" },
    ]);
  });
});
