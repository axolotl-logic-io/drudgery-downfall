import { describe, expect, test } from "vitest";
import type { User } from "@/accounts/users-store.ts";
import { readLibraryPins } from "@/library/library-pin-reads.ts";
import { pinLibraryQuest } from "@/library/library-pin-writes.ts";
import type { ListId } from "@/lists/list.ts";
import type { ListItem } from "@/lists/list-item-store.ts";
import { writeListContents } from "@/lists/list-item-store.ts";
import { readLists, saveList } from "@/lists/list-store.ts";
import { readQuestEntries } from "@/quests/quest-index-store.ts";
import {
  changeQuestStatus,
  ensureLife,
  LIFE_NAME,
  listQuests,
  type Quest,
} from "@/quests/store.ts";
import { addMember } from "../../support/quests/quest-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { writeExpiresRead } from "../test-database/read-cache-test-kit.ts";

// The user's Life, made if they have none.
async function lifeOf(user: User): Promise<Quest> {
  await ensureLife(user.id);
  const life = (await listQuests(user.id)).find((quest) => quest.life);
  if (life === undefined) {
    throw new Error("No Life was made");
  }
  return life;
}

// The quest's Tasks list.
async function tasksOf(user: User, quest: Quest): Promise<ListId> {
  const [tasks] = await readLists(user.id, quest.id);
  if (tasks === undefined) {
    throw new Error("The quest has no Tasks list");
  }
  return tasks.id;
}

async function checkOff(
  user: User,
  quest: Quest,
  task: ListItem,
): Promise<void> {
  await writeListContents(user.id, quest.id, await tasksOf(user, quest), {
    kind: "check",
    id: task.id,
    checkedOff: true,
  });
}

describe("use_case_life", () => {
  test("each user gets one Life with Tasks, Ideas and Prophecies, however often it is asked for", async () => {
    const user = await testUser();

    await Promise.all([ensureLife(user.id), ensureLife(user.id)]);
    await ensureLife(user.id);

    const quests = await listQuests(user.id);

    expect(quests).toMatchObject([
      { name: LIFE_NAME, life: true, status: "active" },
    ]);

    const [life] = quests;
    requireTestCondition(life !== undefined, "No Life was made");

    expect(
      (await readLists(user.id, life.id)).map(({ name, type }) => ({
        name,
        type,
      })),
    ).toStrictEqual([
      { name: "Tasks", type: "task" },
      { name: "Ideas", type: "plain" },
      { name: "Prophecies", type: "date" },
    ]);
  });

  test("pins new Life and keeps it unpinned after the user removes the pin", async () => {
    const user = await testUser();
    function read(): ReturnType<typeof readLibraryPins> {
      return readLibraryPins(user.id);
    }

    await expect(
      writeExpiresRead(read, () => ensureLife(user.id)),
    ).resolves.toBe(true);

    const life = await lifeOf(user);

    await expect(read()).resolves.toStrictEqual([
      { id: life.id, row: null, shownListIds: null },
    ]);

    await pinLibraryQuest(user.id, life.id, false);
    await ensureLife(user.id);

    await expect(read()).resolves.toStrictEqual([]);
  });

  test("refuses to complete Life", async () => {
    const user = await testUser();
    const life = await lifeOf(user);

    await expect(changeQuestStatus(user.id, life.id, "deleted")).resolves.toBe(
      false,
    );
    expect((await lifeOf(user)).status).toBe("active");
  });
});

describe("use_case_view_quests", () => {
  test("counts passages in the grimoires open to the reader", async () => {
    const owner = await testUser();
    const member = await testUser();
    const data = testData(owner);
    const shared = await data.quest("Garden");
    await data.quest("Private notes");
    await addMember(owner, shared.id, member);
    function read(): ReturnType<typeof readQuestEntries> {
      return readQuestEntries(member.id);
    }
    const before = await read();
    const [entry] = before;
    requireTestCondition(
      entry !== undefined,
      "The member can read the shared grimoire",
    );

    expect(
      before.map(({ quest, listCount }) => ({ id: quest.id, listCount })),
    ).toStrictEqual([
      {
        id: shared.id,
        listCount: (await readLists(owner.id, shared.id)).length,
      },
    ]);
    await expect(
      writeExpiresRead(read, () =>
        saveList(owner.id, shared.id, { name: "Planting", type: "plain" }),
      ),
    ).resolves.toBe(true);
    expect((await read()).map(({ listCount }) => listCount)).toStrictEqual([
      entry.listCount + 1,
    ]);
  });

  test("lists each grimoire with its open tasks, newest activity first", async () => {
    const user = await testUser();
    const older = await testData(user).quest("Older");
    const newer = await testData(user).quest("Newer");
    const done = await testData(user).task(older, "Prune");
    await testData(user).task(older, "Plant");
    await checkOff(user, older, done);

    const entries = await readQuestEntries(user.id);

    expect(
      entries.map(({ quest, openTasks }) => ({ id: quest.id, openTasks })),
    ).toStrictEqual([
      { id: older.id, openTasks: 1 },
      { id: newer.id, openTasks: 0 },
    ]);
  });
});
