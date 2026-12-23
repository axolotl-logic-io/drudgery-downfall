import { and, eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { createGrimoire } from "../grimoires/create-grimoire.ts";
import { requireTestCondition } from "../test-condition.ts";
import { readTasksNow, startingPassages } from "./page-reads-test-kit.ts";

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

// The passage as saved, for a save that the grimoire must take.
async function savedPassage(
  ...save: Parameters<typeof savePassage>
): Promise<Passage> {
  const passage = await savePassage(...save);
  requireTestCondition(
    passage !== undefined && "id" in passage,
    "The passage was not saved",
  );
  return passage;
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
  const { tasks } = await startingPassages(owner, quest.id);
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
export { savedPassage, testData, writeAndReadPassage };
