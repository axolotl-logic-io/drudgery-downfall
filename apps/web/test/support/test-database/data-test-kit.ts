import { and, eq } from "drizzle-orm";
import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import { GRIMOIRE_NAME } from "@/domain/grimoires/grimoire-name.ts";
import type { UserId } from "@/domain/ids.ts";
import type { Task } from "@/domain/passages/task.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import { createGrimoire } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { grimoireOwnedBy } from "@/server/db/shared/owner-scope.ts";
import { quests } from "@/server/db/tables/grimoires.ts";

interface TestData {
  readonly quest: (name?: string, createdAt?: Date) => Promise<Grimoire>;
  // A task at the end of the quest's Tasks list.
  readonly task: (
    quest: Grimoire,
    text: string,
    cadence?: Cadence,
  ) => Promise<Task>;
}

async function testGrimoire(
  owner: UserId,
  name: string,
  createdAt: Date | undefined,
): Promise<Grimoire> {
  const quest = await createGrimoire(owner, GRIMOIRE_NAME.parse(name));
  if (createdAt === undefined) {
    return quest;
  }
  await getDb()
    .update(quests)
    .set({ createdAt })
    .where(and(eq(quests.id, quest.id), grimoireOwnedBy(owner)));
  return { ...quest, createdAt };
}

async function writeAndReadPassage(
  ...[user, questId, listId, change]: Parameters<typeof writePassageContents>
): Promise<
  Awaited<ReturnType<typeof writePassageContents>> & {
    readonly list?: {
      readonly version: number;
      readonly tasks: readonly Task[];
    };
  }
> {
  const written = await writePassageContents(user, questId, listId, change);
  if (written.result !== "saved") {
    return written;
  }
  const tasks = await readTasksNow(user, questId, listId);
  return { ...written, list: { version: written.version, tasks } };
}

async function testTask(
  owner: UserId,
  quest: Grimoire,
  text: string,
  cadence?: Cadence,
): Promise<Task> {
  const [tasks] = await readPassages(owner, quest.id);
  if (tasks === undefined) {
    throw new Error("The quest has no Tasks list");
  }
  const { list } = await writeAndReadPassage(owner, quest.id, tasks.id, {
    kind: "add",
    text,
    cadence,
  });
  const task = list?.tasks.at(-1);
  if (task === undefined) {
    throw new Error("The task was not saved");
  }
  return task;
}

function testData(user: User): TestData {
  return {
    quest: (name?: string, createdAt?: Date): Promise<Grimoire> =>
      testGrimoire(user.id, name ?? "Test quest", createdAt),
    task: (quest: Grimoire, text: string, cadence?: Cadence): Promise<Task> =>
      testTask(user.id, quest, text, cadence),
  };
}

export type { TestData };
export { testData, writeAndReadPassage };
