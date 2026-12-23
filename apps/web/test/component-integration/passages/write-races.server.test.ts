// Writes that meet in one grimoire: the later one waits for the earlier one's
// locks, and then acts on what it finds.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  savedPassage,
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import {
  inTurn,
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

describe("two adds to one passage", () => {
  test("take different places and task numbers", async () => {
    const shared = await sharedTask();
    const { grimoire, passageId } = shared;

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () => changeAsMember(shared, { kind: "add", text: "Run" }),
        () =>
          changeAsMember(shared, {
            kind: "add",
            text: "Swim",
            cadence: "daily",
          }),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved", version: 2 } },
      { value: { kind: "saved", version: 3 } },
    ]);

    await expect(
      getDb()
        .select({
          text: tasks.text,
          position: tasks.position,
          number: tasks.taskNumber,
        })
        .from(tasks)
        .where(eq(tasks.passageId, passageId))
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

describe("a tally's first total of the day", () => {
  // The added tally locks the grimoire and then the passage's tasks. The total
  // locks its task, and then needs the grimoire to stay.
  test("is saved while another tally is added to its passage", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire("Novel");
    const passage = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });
    const added = await writeAndReadPassage(owner.id, grimoire.id, passage.id, {
      kind: "add",
      text: "Words written",
    });
    const words = added.passage?.tasks[0];
    requireTestCondition(words !== undefined, "The tally was not saved");

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () =>
          writePassageContents(owner.id, grimoire.id, passage.id, {
            kind: "add",
            text: "Books read",
          }),
        () =>
          writeTallyDay(owner.id, grimoire.id, { id: words.id, amount: "5" }),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved" } },
      { value: "saved" },
    ]);
  });
});
