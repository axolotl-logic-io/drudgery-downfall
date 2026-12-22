import { describe, expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { Task } from "@/domain/passages/task.ts";
import { readGrimoireEntries } from "@/server/db/features/grimoires/grimoire-index-reads.ts";
import { readGrimoirePins } from "@/server/db/features/grimoires/grimoire-pin-reads.ts";
import { pinGrimoire } from "@/server/db/features/grimoires/grimoire-pin-writes.ts";
import {
  changeGrimoireStatus,
  ensureLife,
  LIFE_NAME,
} from "@/server/db/features/grimoires/grimoire-writes.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

// The user's Life, made if they have none.
async function lifeOf(user: User): Promise<Grimoire> {
  await ensureLife(user.id);
  const life = (await listGrimoires(user.id)).find((quest) => quest.life);
  if (life === undefined) {
    throw new Error("No Life was made");
  }
  return life;
}

// The quest's Tasks list.
async function tasksOf(user: User, quest: Grimoire): Promise<PassageId> {
  const [tasks] = await readPassages(user.id, quest.id);
  if (tasks === undefined) {
    throw new Error("The quest has no Tasks list");
  }
  return tasks.id;
}

async function checkOff(
  user: User,
  quest: Grimoire,
  task: Task,
): Promise<void> {
  await writePassageContents(user.id, quest.id, await tasksOf(user, quest), {
    kind: "check",
    id: task.id,
    checkedOff: true,
  });
}

describe("use_case_life", () => {
  test("each user gets one Life with Tasks, however often it is asked for", async () => {
    const user = await testUser();

    await Promise.all([ensureLife(user.id), ensureLife(user.id)]);
    await ensureLife(user.id);

    const quests = await listGrimoires(user.id);

    expect(quests).toMatchObject([
      { name: LIFE_NAME, life: true, status: "active" },
    ]);

    const [life] = quests;
    requireTestCondition(life !== undefined, "No Life was made");

    expect(
      (await readPassages(user.id, life.id)).map(({ name, type }) => ({
        name,
        type,
      })),
    ).toStrictEqual([{ name: "Tasks", type: "task" }]);
  });

  test("pins new Life and keeps it unpinned after the user removes the pin", async () => {
    const user = await testUser();
    function read(): ReturnType<typeof readGrimoirePins> {
      return readGrimoirePins(user.id);
    }

    await expect(
      doesWriteExpireRead(read, () => ensureLife(user.id)),
    ).resolves.toBe(true);

    const life = await lifeOf(user);

    await expect(read()).resolves.toStrictEqual([
      { id: life.id, row: null, shownPassageIds: null },
    ]);

    await pinGrimoire(user.id, life.id, false);
    await ensureLife(user.id);

    await expect(read()).resolves.toStrictEqual([]);
  });

  test("refuses to complete Life", async () => {
    const user = await testUser();
    const life = await lifeOf(user);

    await expect(
      changeGrimoireStatus(user.id, life.id, "deleted"),
    ).resolves.toBe("missing");
    expect((await lifeOf(user)).status).toBe("active");
  });
});

describe("use_case_view_grimoires", () => {
  test("counts passages in the grimoires open to the reader", async () => {
    const owner = await testUser();
    const member = await testUser();
    const data = testData(owner);
    const shared = await data.quest("Garden");
    await data.quest("Private notes");
    await addMember(owner, shared.id, member);
    function read(): ReturnType<typeof readGrimoireEntries> {
      return readGrimoireEntries(member.id);
    }
    const before = await read();
    const [entry] = before;
    requireTestCondition(
      entry !== undefined,
      "The member can read the shared grimoire",
    );

    expect(
      before.map(({ quest, passageCount }) => ({ id: quest.id, passageCount })),
    ).toStrictEqual([
      {
        id: shared.id,
        passageCount: (await readPassages(owner.id, shared.id)).length,
      },
    ]);
    await expect(
      doesWriteExpireRead(read, () =>
        savePassage(owner.id, shared.id, { name: "Planting", type: "task" }),
      ),
    ).resolves.toBe(true);
    expect(
      (await read()).map(({ passageCount }) => passageCount),
    ).toStrictEqual([entry.passageCount + 1]);
  });

  test("lists each grimoire with its open tasks, newest activity first", async () => {
    const user = await testUser();
    const older = await testData(user).quest("Older");
    const newer = await testData(user).quest("Newer");
    const done = await testData(user).task(older, "Prune");
    await testData(user).task(older, "Plant");
    await checkOff(user, older, done);

    const entries = await readGrimoireEntries(user.id);

    expect(
      entries.map(({ quest, openTasks }) => ({ id: quest.id, openTasks })),
    ).toStrictEqual([
      { id: older.id, openTasks: 1 },
      { id: newer.id, openTasks: 0 },
    ]);
  });
});
