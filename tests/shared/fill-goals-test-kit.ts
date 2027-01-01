import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";

/** Makes as many new active goals as a person can have. */
function fillGoals(user: User, count = ACTIVE_GOALS_MAX): Promise<readonly Goal[]> {
  const data = testData(user);
  return Promise.all(Array.from({ length: count }, (_, index) => data.goal(`Goal ${index + 1}`)));
}

export { fillGoals };
