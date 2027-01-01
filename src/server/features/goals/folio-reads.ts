import { CONTENT_OF, type Passage, type PassageId } from "@/domain/features/passages/passage.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { outlineNode } from "@/server/features/essays/essay-nodes.ts";
import type { FolioRow } from "@/server/features/goals/folio-columns.ts";
import {
  outlineBranch,
  outlineChildren,
  outlineSummary,
} from "@/shared/features/essays/outline.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { PassageContent, PassageSummary } from "@/shared/features/passages/passage-summary.ts";

interface Folio {
  readonly passages: PassageSummary[];
  readonly tallies: TallyGoal | undefined;
}

function byPassage<T extends { readonly passageId: PassageId }>(
  rows: readonly T[],
): ReadonlyMap<PassageId, readonly T[]> {
  return Map.groupBy(rows, ({ passageId }) => passageId);
}

function withoutPassageId<T extends { readonly passageId: PassageId }>({
  passageId: _passageId,
  ...content
}: T): Omit<T, "passageId"> {
  return content;
}

function toFolio(goalId: GoalId, row: FolioRow): Folio {
  const tasksByPassage = byPassage(row.tasks);
  const references = byPassage(row.references);
  const nodes = byPassage(row.nodes);
  function contentOf({ id, type }: Passage): PassageContent {
    const kind = CONTENT_OF[type];
    switch (kind) {
      case "essay": {
        const outline = (nodes.get(id) ?? []).map(outlineNode);
        const essay = outlineSummary(outlineBranch(outlineChildren(outline), null));
        return { kind, essay };
      }
      case "zotero":
        return {
          kind,
          references: (references.get(id) ?? []).map(withoutPassageId),
        };
      case "list":
        return {
          kind,
          contents: (tasksByPassage.get(id) ?? []).map(withoutPassageId),
        };
      default:
        return kind satisfies never;
    }
  }
  const summaries = row.passages.map(
    (passage): PassageSummary => ({
      passage,
      // A collection's items show on the goal's own page.
      href: CONTENT_OF[passage.type] === "list" ? goalPath(goalId) : goalPath(goalId, passage.id),
      content: contentOf(passage),
    }),
  );
  const tallies: TallyGoal | undefined = row.passages.some(({ type }) => type === "tally")
    ? {
        today: row.today,
        tallies: row.tallies,
      }
    : undefined;
  return { passages: summaries, tallies };
}

export type { Folio };
export { toFolio };
