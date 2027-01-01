import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

/** How many active goals the person has, with the goals that others share with them. */
async function readActiveGoalCount(user: UserId): Promise<number> {
  "use cache";
  return await withAppErrors(
    "readActiveGoalCount",
    async () => {
      const rows = await getDb()
        .select({ id: goals.id, active: isActiveFor(user) })
        .from(goals)
        .where(goalOpenTo(user));
      // Someone else can complete or bring back a goal that they share, so every goal counts.
      keepRead(
        user,
        rows.map(({ id }) => id),
      );
      return rows.filter(({ active }) => active).length;
    },
    user,
  );
}

export { readActiveGoalCount };
