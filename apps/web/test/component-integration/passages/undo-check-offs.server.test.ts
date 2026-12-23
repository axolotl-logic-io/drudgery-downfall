// Undo and Redo of check-offs, and of changes that wait for another write.
import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { tasks as listItems } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { readTasksNow } from "../../support/test-database/page-reads-test-kit.ts";
import {
  checkOffsIn,
  fromPassage,
  type SharedTask,
  sharedTask,
} from "./check-off-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

// Changes the shared task as its member, and answers the version saved.
async function savedVersion(
  { owner, quest, listId }: SharedTask,
  body: Parameters<typeof writePassageContents>[3],
): Promise<number> {
  const written = await writePassageContents(owner.id, quest.id, listId, body);
  requireTestCondition(written.result === "saved", "The change was refused");
  return written.version;
}

async function memberCheckOff(
  shared: SharedTask,
  isCheckedOff: boolean,
): Promise<number> {
  const written = await fromPassage(shared.member, shared, isCheckedOff);
  requireTestCondition("version" in written, "The check-off was not saved");
  return written.version;
}

describe("undoing a check-off's change", () => {
  test("gives an unchecked task its check-off back without the people who deleted their accounts", async () => {
    const shared = await sharedTask();
    const { owner, member, quest } = shared;
    await fromPassage(owner, shared, true);

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([
      { by: owner.id, healed: member.id },
    ]);

    const written = await fromPassage(owner, shared, false);
    requireTestCondition("version" in written, "The uncheck was not saved");
    await getDb().delete(users).where(eq(users.id, member.id));

    await savedVersion(shared, { kind: "undo", version: written.version });

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([
      { by: owner.id, healed: null },
    ]);
  });

  test("gives a check-off back once the quest it was earned in is deleted", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("daily");
    const check = { kind: "check", id: task.id } as const;
    await writePassageContents(owner.id, origin.id, tasks.id, {
      ...check,
      checkedOff: true,
    });
    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    });
    const unchecked = await writePassageContents(
      owner.id,
      destination.id,
      incoming.id,
      { ...check, checkedOff: false },
    );
    requireTestCondition(unchecked.result === "saved", "It stayed checked");
    await getDb().delete(quests).where(eq(quests.id, origin.id));

    await expect(
      writePassageContents(owner.id, destination.id, incoming.id, {
        kind: "undo",
        version: unchecked.version,
      }),
    ).resolves.toMatchObject({ result: "saved" });

    await expect(
      getDb()
        .select({ questId: events.questId, earned: events.earnedQuestId })
        .from(events)
        .where(
          and(eq(events.userId, owner.id), eq(events.event, "checking-off")),
        ),
    ).resolves.toStrictEqual([{ questId: destination.id, earned: null }]);
  });

  test("checks the task again without a check-off once its author's account is deleted", async () => {
    const shared = await sharedTask();
    const { owner, member, quest, listId, task } = shared;
    await memberCheckOff(shared, true);
    const unchecked = await memberCheckOff(shared, false);
    await getDb().delete(users).where(eq(users.id, member.id));

    await savedVersion(shared, { kind: "undo", version: unchecked });

    await expect(checkOffsIn(quest)).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([{ id: task.id, checkedOff: true }]);
  });

  test("is refused once the task is checked off again", async () => {
    const shared = await sharedTask();
    await memberCheckOff(shared, true);
    const unchecked = await memberCheckOff(shared, false);
    await memberCheckOff(shared, true);

    await expect(
      writePassageContents(shared.owner.id, shared.quest.id, shared.listId, {
        kind: "undo",
        version: unchecked,
      }),
    ).resolves.toStrictEqual({ result: "unchanged" });
    await expect(checkOffsIn(shared.quest)).resolves.toHaveLength(1);
  });

  test("is refused for a repeating task once its period has passed", async () => {
    const shared = await sharedTask();
    const checked = await memberCheckOff(shared, true);
    await getDb()
      .update(listItems)
      .set({ checkedOffOn: "2020-01-01" })
      .where(eq(listItems.id, shared.task.id));

    await expect(
      writePassageContents(shared.owner.id, shared.quest.id, shared.listId, {
        kind: "undo",
        version: checked,
      }),
    ).resolves.toStrictEqual({ result: "unchanged" });
    await expect(checkOffsIn(shared.quest)).resolves.toHaveLength(1);
  });
});

describe("an Undo that waits", () => {
  test("for another Undo of the same change is refused, and changes nothing", async () => {
    const shared = await sharedTask();
    const { owner, member, quest, listId } = shared;
    await memberCheckOff(shared, true);
    const unchecked = await memberCheckOff(shared, false);
    const undo = { kind: "undo", version: unchecked } as const;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, quest.id);
          await startWrites();
        },
        () => writePassageContents(owner.id, quest.id, listId, undo),
        () => writePassageContents(member.id, quest.id, listId, undo),
      ),
    ).resolves.toStrictEqual([
      {
        status: "fulfilled",
        value: { result: "saved", version: unchecked + 1 },
      },
      { status: "fulfilled", value: { result: "unchanged" } },
    ]);
    await expect(checkOffsIn(quest)).resolves.toHaveLength(1);
  });

  test.each([
    { who: "the check-off's author", by: "member" },
    { who: "a person it healed", by: "owner" },
  ] as const)(
    "for $who to delete their account goes on without them",
    async ({ by }) => {
      const shared = await sharedTask();
      const { owner, member, quest, listId, task } = shared;
      await fromPassage(shared[by], shared, true);
      const unchecked = await fromPassage(shared[by], shared, false);
      requireTestCondition("version" in unchecked, "It was not unchecked");

      await expect(
        writeWhileHeld(
          async (tx, startWrites) => {
            await lockAccount(tx, member.id);
            await startWrites();
            // The Undo waits for the account, and holds nothing after it.
            await lockGrimoire(tx, quest.id, { noWait: true });
            await tx.delete(users).where(eq(users.id, member.id));
          },
          () =>
            writePassageContents(owner.id, quest.id, listId, {
              kind: "undo",
              version: unchecked.version,
            }),
        ),
      ).resolves.toMatchObject([{ value: { result: "saved" } }]);

      const left = { member: [], owner: [{ by: owner.id, healed: null }] };

      await expect(checkOffsIn(quest)).resolves.toStrictEqual(left[by]);
      await expect(
        readTasksNow(owner.id, quest.id, listId),
      ).resolves.toMatchObject([{ id: task.id, checkedOff: true }]);
    },
  );
});
