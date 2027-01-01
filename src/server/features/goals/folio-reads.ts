import type { Label } from "@/domain/features/passages/label.ts";
import { CONTENT_OF, type Passage, type PassageId } from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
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
  readonly pins: readonly PassagePin[];
  readonly tallies: TallyGoal | undefined;
  readonly labels: readonly Label[];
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
    ({ pinnedPosition: _place, pinnedRow: _row, ...passage }): PassageSummary => ({
      passage,
      href: goalPath(goalId, passage.id),
      content: contentOf(passage),
    }),
  );
  const pins = row.passages
    .flatMap(({ id, pinnedPosition, pinnedRow }) => {
      if (pinnedPosition === null) {
        return [];
      }
      return [{ position: pinnedPosition, pin: { id, row: pinnedRow } }];
    })
    .sort((left, right) => left.position - right.position)
    .map(({ pin }) => pin);
  const tallies: TallyGoal | undefined = row.passages.some(({ type }) => type === "tally")
    ? {
        today: row.today,
        tallies: row.tallies,
      }
    : undefined;
  return { passages: summaries, pins, tallies, labels: row.labels };
}

export type { Folio };
export { toFolio };
