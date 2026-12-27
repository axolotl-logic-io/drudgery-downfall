import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";

async function ownerWithGrimoire(name: string): Promise<{
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly passageId: PassageId;
}> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire(name);
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  await signIn(owner);
  return { owner, grimoire, passageId: tasks.id };
}

export { ownerWithGrimoire };
