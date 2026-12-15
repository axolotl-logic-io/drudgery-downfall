import { and, eq } from "drizzle-orm";
import { grimoireOwnedBy } from "@/accounts/owner-scope.ts";
import type { User } from "@/accounts/users-store.ts";
import { getDb } from "@/db/client.ts";
import { quests } from "@/db/tables/grimoires.ts";
import { GRIMOIRE_NAME } from "@/grimoires/grimoire-name.ts";
import { createGrimoire, type Grimoire } from "@/grimoires/store.ts";
import type { UserId } from "@/ids.ts";
import { readPassages } from "@/passages/passage-store.ts";
import {
  readSpellsNow,
  type Spell,
  writePassageContents,
} from "@/passages/spell-store.ts";

import type { Cadence } from "@/streaks/streaks.ts";

interface TestData {
  readonly quest: (name?: string, createdAt?: Date) => Promise<Grimoire>;
  // A task at the end of the quest's Tasks list.
  readonly task: (
    quest: Grimoire,
    text: string,
    cadence?: Cadence,
  ) => Promise<Spell>;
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
      readonly spells: readonly Spell[];
    };
  }
> {
  const written = await writePassageContents(user, questId, listId, change);
  if (written.result !== "saved") {
    return written;
  }
  const spells = await readSpellsNow(user, questId, listId);
  return { ...written, list: { version: written.version, spells } };
}

async function testTask(
  owner: UserId,
  quest: Grimoire,
  text: string,
  cadence?: Cadence,
): Promise<Spell> {
  const [tasks] = await readPassages(owner, quest.id);
  if (tasks === undefined) {
    throw new Error("The quest has no Tasks list");
  }
  const { list } = await writeAndReadPassage(owner, quest.id, tasks.id, {
    kind: "add",
    text,
    cadence,
  });
  const task = list?.spells.at(-1);
  if (task === undefined) {
    throw new Error("The task was not saved");
  }
  return task;
}

function testData(user: User): TestData {
  return {
    quest: (name?: string, createdAt?: Date): Promise<Grimoire> =>
      testGrimoire(user.id, name ?? "Test quest", createdAt),
    task: (quest: Grimoire, text: string, cadence?: Cadence): Promise<Spell> =>
      testTask(user.id, quest, text, cadence),
  };
}

export type { TestData };
export { testData, writeAndReadPassage };
