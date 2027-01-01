import type { Route } from "next";
import type { GoalId } from "@/domain/shared/ids.ts";
import { GOALS_SEGMENT } from "@/shared/constants/routes.ts";

/** The page of a goal, or of one of its parts: a collection, an item, an essay, or Members. */
function goalPath(id: GoalId, part?: string): Route {
  const path = `/${GOALS_SEGMENT}/${id}` as const;
  return part === undefined ? path : `${path}/${part}`;
}

/** The goal's own page, with Zotero setup open over it. */
function zoteroSetupPath(id: GoalId): Route {
  return `${goalPath(id)}?section=zotero`;
}

export { goalPath, zoteroSetupPath };
