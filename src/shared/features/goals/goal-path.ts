import type { Route } from "next";
import type { GoalId } from "@/domain/shared/ids.ts";
import { GOALS_SEGMENT } from "@/shared/constants/routes.ts";

/** The page of a goal, or of one of its parts: an item, an essay, its history, or Members. */
function goalPath(id: GoalId, part?: string): Route {
  const path = `/${GOALS_SEGMENT}/${id}` as const;
  return part === undefined ? path : `${path}/${part}`;
}

/** What was done for the goal, week by week. */
function goalHistoryPath(id: GoalId): Route {
  return goalPath(id, "history");
}

export { goalHistoryPath, goalPath };
