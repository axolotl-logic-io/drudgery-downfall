import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import { readGrimoireTallies } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";

interface Writing {
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly passage: Passage;
  readonly words: Tally;
}

async function writing(): Promise<Writing> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire("Novel");
  const passage = await savedPassage(owner.id, grimoire.id, {
    name: "Counts",
    type: "tally",
  });
  await writePassageContents(owner.id, grimoire.id, passage.id, {
    kind: "add",
    text: "Words written",
  });
  const [words] =
    (await readGrimoireTallies(owner.id, grimoire.id))?.tallies ?? [];
  if (words === undefined) {
    throw new Error("The tally was not saved");
  }
  return { owner, grimoire, passage, words };
}

async function tallyOf(
  user: User,
  grimoire: Grimoire,
): Promise<Tally | undefined> {
  return (await readGrimoireTallies(user.id, grimoire.id))?.tallies[0];
}

function increment(
  user: UserId,
  grimoire: GrimoireId,
  id: TaskId,
  amount: string,
): ReturnType<typeof writeTallyDay> {
  return writeTallyDay(user, grimoire, { kind: "increment", id, amount });
}

export { increment, tallyOf, writing };
