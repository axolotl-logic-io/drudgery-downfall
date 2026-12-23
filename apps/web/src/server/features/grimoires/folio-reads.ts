// A grimoire's folio: every passage with what it holds, the passages pinned on
// its Overview, and its tallies. folio-columns.ts reads what it is made from.
import type { Route } from "next";
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { outlineNode } from "@/server/features/essays/essay-nodes.ts";
import type { FolioRow } from "@/server/features/grimoires/folio-columns.ts";
import {
  outlineBranch,
  outlineChildren,
  outlineSummary,
} from "@/util/features/essays/outline.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

interface Folio {
  readonly passages: PassageSummary[];
  // The pinned passages, in their pinned order.
  readonly pins: readonly PassagePin[];
  // Undefined when the grimoire has no tally passage.
  readonly tallies: TallyGrimoire | undefined;
}

function byPassage<T extends { readonly passageId: PassageId }>(
  rows: readonly T[],
): ReadonlyMap<PassageId, readonly T[]> {
  return Map.groupBy(rows, ({ passageId }) => passageId);
}

// A row as its passage's page shows it, without the passage's id.
function withoutPassageId<T extends { readonly passageId: PassageId }>({
  passageId: _passageId,
  ...content
}: T): Omit<T, "passageId"> {
  return content;
}

// The folio that folioColumn read for a grimoire.
function toFolio(
  { id: grimoireId, name }: { readonly id: GrimoireId; readonly name: string },
  row: FolioRow,
): Folio {
  const tasksByPassage = byPassage(row.tasks);
  const references = byPassage(row.references);
  const nodes = byPassage(row.nodes);
  const summaries = row.passages.map(
    ({
      pinnedPosition: _place,
      pinnedRow: _row,
      ...passage
    }): PassageSummary => {
      const href: Route = grimoirePath(grimoireId, passage.id);
      if (passage.type === "essay") {
        const outline = (nodes.get(passage.id) ?? []).map(outlineNode);
        const essay = outlineSummary(
          outlineBranch(outlineChildren(outline), null),
        );
        return { passage, href, contents: [], essay };
      }
      if (passage.type === "zotero-collection") {
        const zotero = (references.get(passage.id) ?? []).map(withoutPassageId);
        return { passage, href, contents: [], zotero };
      }
      const contents = (tasksByPassage.get(passage.id) ?? []).map(
        withoutPassageId,
      );
      return { passage, href, contents };
    },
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
  const tallies: TallyGrimoire | undefined = row.passages.some(
    ({ type }) => type === "tally",
  )
    ? {
        grimoire: { id: grimoireId, name },
        today: row.today,
        tallies: row.tallies,
      }
    : undefined;
  return { passages: summaries, pins, tallies };
}

export type { Folio };
export { toFolio };
