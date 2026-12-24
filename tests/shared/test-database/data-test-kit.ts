import { and, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { createGrimoire } from "#tests/shared/create-grimoire-test-kit.ts";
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
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { readTasksNow, startingPassages } from "./page-reads-test-kit.ts";

interface TestData {
  readonly grimoire: (name?: string, createdAt?: Date) => Promise<Grimoire>;
  // A task at the end of the grimoire's Tasks passage.
  readonly task: (
    grimoire: Grimoire,
    text: string,
    cadence?: Cadence,
  ) => Promise<Task>;
}

async function testGrimoire(
  owner: UserId,
  name: string,
  createdAt: Date | undefined,
): Promise<Grimoire> {
  const grimoire = await createGrimoire(owner, GRIMOIRE_NAME.parse(name));
  if (createdAt === undefined) {
    return grimoire;
  }
  await getDb()
    .update(grimoires)
    .set({ createdAt })
    .where(and(eq(grimoires.id, grimoire.id), grimoireOwnedBy(owner)));
  return { ...grimoire, createdAt };
}

// The passage as saved, for a save that the grimoire must take.
async function savedPassage(
  ...save: Parameters<typeof savePassage>
): Promise<Passage> {
  const passage = await savePassage(...save);
  requireTestCondition(
    typeof passage === "object" && "id" in passage,
    "The passage was not saved",
  );
  return passage;
}

async function writeAndReadPassage(
  ...[user, grimoireId, passageId, change]: Parameters<
    typeof writePassageContents
  >
): Promise<
  Awaited<ReturnType<typeof writePassageContents>> & {
    readonly passage?: {
      readonly version: number;
      readonly tasks: readonly Task[];
    };
  }
> {
  const written = await writePassageContents(
    user,
    grimoireId,
    passageId,
    change,
  );
  if (written.kind !== "saved") {
    return written;
  }
  const tasks = await readTasksNow(user, grimoireId, passageId);
  return { ...written, passage: { version: written.version, tasks } };
}

async function testTask(
  owner: UserId,
  grimoire: Grimoire,
  text: string,
  cadence?: Cadence,
): Promise<Task> {
  const { tasks } = await startingPassages(owner, grimoire.id);
  const { passage } = await writeAndReadPassage(owner, grimoire.id, tasks.id, {
    kind: "add",
    text,
    cadence,
  });
  const task = passage?.tasks.at(-1);
  if (task === undefined) {
    throw new Error("The task was not saved");
  }
  return task;
}

function testData(user: User): TestData {
  return {
    grimoire: (name?: string, createdAt?: Date): Promise<Grimoire> =>
      testGrimoire(user.id, name ?? "Test grimoire", createdAt),
    task: (
      grimoire: Grimoire,
      text: string,
      cadence?: Cadence,
    ): Promise<Task> => testTask(user.id, grimoire, text, cadence),
  };
}

export type { TestData };
export { savedPassage, testData, writeAndReadPassage };
