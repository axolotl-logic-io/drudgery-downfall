import type { Route } from "next";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { GRIMOIRES_SEGMENT } from "@/shared/domain/routes.ts";

function grimoirePath(id: GrimoireId, section?: string): Route {
  const path = `/${GRIMOIRES_SEGMENT}/${id}` as const;
  if (section === undefined) {
    return path;
  }
  return `${path}?section=${section}`;
}

export { grimoirePath };
