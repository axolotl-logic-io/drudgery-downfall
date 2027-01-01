import type { Route } from "next";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

function essayPath({ goalId, essayId }: EssayAddress): Route {
  return goalPath(goalId, essayId);
}

function essayExportPath(address: EssayAddress): Route {
  return `${essayPath(address)}?export=1`;
}

function paragraphPath(address: EssayAddress, target: ParagraphTarget): Route {
  const essay = essayPath(address);
  if ("id" in target) {
    return `${essay}?paragraph=${target.id}`;
  }
  const { place } = target;
  if (place.kind === "end") {
    return `${essay}?paragraph=new`;
  }
  return `${essay}?paragraph=new&${place.kind}=${place.id}`;
}

export { essayExportPath, essayPath, paragraphPath };
