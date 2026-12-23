import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { readGrimoireEntries } from "../../support/grimoires/grimoire-list-test-kit.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readPassages,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

// The grimoire's Tasks passage.
async function tasksOf(user: User, grimoire: Grimoire): Promise<PassageId> {
  return (await startingPassages(user.id, grimoire.id)).tasks.id;
}

async function checkOff(
  user: User,
  grimoire: Grimoire,
  task: Task,
): Promise<void> {
  await writePassageContents(
    user.id,
    grimoire.id,
    await tasksOf(user, grimoire),
    {
      kind: "check",
      id: task.id,
      checkedOff: true,
    },
  );
}

describe("the grimoires a user can open", () => {
  test("counts passages in the grimoires open to the reader", async () => {
    const owner = await testUser();
    const member = await testUser();
    const data = testData(owner);
    const shared = await data.grimoire("Garden");
    await data.grimoire("Private notes");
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
      before.map(({ grimoire, passageCount }) => ({
        id: grimoire.id,
        passageCount,
      })),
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
    const older = await testData(user).grimoire("Older");
    const newer = await testData(user).grimoire("Newer");
    const done = await testData(user).task(older, "Prune");
    await testData(user).task(older, "Plant");
    await checkOff(user, older, done);

    const entries = await readGrimoireEntries(user.id);

    expect(
      entries.map(({ grimoire, openTasks }) => ({
        id: grimoire.id,
        openTasks,
      })),
    ).toStrictEqual([
      { id: older.id, openTasks: 1 },
      { id: newer.id, openTasks: 0 },
    ]);
  });
});
