import { readPassageSummaries } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

async function readPins(user: User, goalId: GoalId): Promise<readonly PassagePin[]> {
  return (await readPassageSummaries(user.id, goalId))?.pins ?? [];
}

export { readPins };
