// An owner's first passage, and changes to its tasks.
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { startingPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

// Change makes one change to the passage as its owner, and answers with the
// passage after it.
async function taskChanges(): Promise<{
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly passageId: PassageId;
  readonly change: (
    body: Parameters<typeof writeAndReadPassage>[3],
  ) => ReturnType<typeof writeAndReadPassage>;
}> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire();
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  const { id: passageId } = tasks;
  function change(
    body: Parameters<typeof writeAndReadPassage>[3],
  ): ReturnType<typeof writeAndReadPassage> {
    return writeAndReadPassage(owner.id, grimoire.id, passageId, body);
  }
  return { owner, grimoire, passageId, change };
}

export { taskChanges };
