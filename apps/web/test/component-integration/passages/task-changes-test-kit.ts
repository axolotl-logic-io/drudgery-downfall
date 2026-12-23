// An owner's first passage, and changes to its tasks.
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

// Change makes one change to the passage as its owner, and answers with the
// passage after it.
async function taskChanges(): Promise<{
  readonly owner: User;
  readonly quest: Grimoire;
  readonly listId: PassageId;
  readonly change: (
    body: Parameters<typeof writeAndReadPassage>[3],
  ) => ReturnType<typeof writeAndReadPassage>;
}> {
  const owner = await testUser();
  const quest = await testData(owner).quest();
  const [list] = await readPassages(owner.id, quest.id);
  requireTestCondition(list !== undefined, "Missing list");
  const { id: listId } = list;
  function change(
    body: Parameters<typeof writeAndReadPassage>[3],
  ): ReturnType<typeof writeAndReadPassage> {
    return writeAndReadPassage(owner.id, quest.id, listId, body);
  }
  return { owner, quest, listId, change };
}

export { taskChanges };
