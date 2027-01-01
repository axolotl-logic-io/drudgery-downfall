import { and, eq, type SQL } from "drizzle-orm";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { GOAL_ID, type GoalId, type UserId } from "@/domain/shared/ids.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
  sharingOf,
} from "@/server/features/goals/goal-sharing.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalStatusFor } from "@/server/shared/db/goal-status-for.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const STORED_FIELDS = {
  id: goals.id,
  motivation: goals.motivation,
  name: goals.name,
  createdAt: goals.createdAt,
} as const;

type GoalFields = typeof STORED_FIELDS & { readonly status: SQL<GoalStatus> };

// Drizzle gives null for all of a left join's fields when the first one is.
function goalFields(viewer: UserId): GoalFields {
  return { ...STORED_FIELDS, status: goalStatusFor(viewer) };
}

function toGoal(viewer: UserId, row: Row<GoalFields> & SharingRow): Goal {
  return {
    id: row.id,
    name: row.name,
    motivation: row.motivation ?? undefined,
    createdAt: row.createdAt,
    status: row.status,
    sharing: sharingOf(viewer, row),
  };
}

async function getGoal(user: UserId, id: string): Promise<Goal | undefined> {
  const goalId = GOAL_ID.safeParse(id).data;
  if (goalId === undefined) {
    return undefined;
  }
  return await readGoal(user, goalId);
}

async function readGoal(user: UserId, goalId: GoalId): Promise<Goal | undefined> {
  "use cache";
  keepRead(user, [goalId]);
  const [row] = await withAppErrors(
    "readGoal",
    () =>
      getDb()
        .select({ ...goalFields(user), ...SHARING_COLUMNS })
        .from(goals)
        .where(and(eq(goals.id, goalId), goalOpenTo(user))),
    user,
  );
  return row && toGoal(user, row);
}

export type { GoalFields };
export { getGoal, goalFields, toGoal };
