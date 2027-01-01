import type { Route } from "next";
import { NODE_ID, NODE_PLACE } from "@/domain/features/essays/outline.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

type SearchParameters = Readonly<Record<string, unknown>>;

interface GoalDestination {
  readonly view: GoalView;
  readonly target: ParagraphTarget | undefined;
  readonly exporting: boolean;
  readonly settingUpZotero: boolean;
}

const SECTION_PARAMETER = "section";

function partOf(part: unknown): GoalView["section"] | undefined {
  if (part === "members" || part === "history") {
    return part;
  }
  return PASSAGE_ID.safeParse(part).data;
}

function parseParagraphTarget(
  paragraph: unknown,
  after: unknown,
  inside: unknown,
): ParagraphTarget | undefined {
  if (paragraph === "new") {
    if (after === undefined && inside === undefined) {
      return { place: { kind: "end" } };
    }
    if (after !== undefined && inside !== undefined) {
      return undefined;
    }
    const place = NODE_PLACE.safeParse({
      kind: after === undefined ? "inside" : "after",
      id: after ?? inside,
    }).data;
    return place === undefined ? undefined : { place };
  }
  const id = NODE_ID.safeParse(paragraph).data;
  if (id !== undefined) {
    return { id };
  }
  return undefined;
}

/** What an address inside a goal shows, or undefined if a goal has no such part. */
function goalDestination(
  part: string | undefined,
  { section: opened, paragraph, after, inside, export: exported }: SearchParameters,
): GoalDestination | undefined {
  const section = part === undefined ? "overview" : partOf(part);
  if (section === undefined) {
    return undefined;
  }
  const isExporting = exported === "1";
  const target = parseParagraphTarget(paragraph, after, inside);
  return {
    view: {
      section,
      citing: target !== undefined && !isExporting,
    },
    target,
    exporting: isExporting,
    settingUpZotero: part === undefined && opened === "zotero",
  };
}

/**
 * The new address of a goal's part, from when the part was in the query:
 * `/goals/GOAL_ID?section=PART`.
 */
function movedAddress(goalId: string, query: SearchParameters): Route | undefined {
  const goal = GOAL_ID.safeParse(goalId).data;
  const section = partOf(query[SECTION_PARAMETER]);
  if (goal === undefined || section === undefined) {
    return undefined;
  }
  const kept = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (name !== SECTION_PARAMETER && typeof value === "string") {
      kept.set(name, value);
    }
  }
  const path = goalPath(goal, section);
  return kept.size === 0 ? path : `${path}?${kept.toString()}`;
}

export type { GoalDestination, SearchParameters };
export { goalDestination, movedAddress };
