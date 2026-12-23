// What the Grimoires page shows: the folios with each list's summary as the
// Overview shows it, or what a search found.

import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { GrimoirePin } from "@/domain/features/grimoires/grimoire-pin.ts";
import type { GrimoireSearch } from "@/domain/features/grimoires/grimoire-search.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface GrimoireFolio {
  readonly id: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly defaultPassages: readonly PassageId[];
  readonly tallies: TallyGrimoire | undefined;
}

// The page without a search.
interface GrimoiresBrowsing {
  readonly entries: readonly GrimoireListEntry[];
  readonly needsLife: boolean;
  readonly pins: readonly GrimoirePin[];
  readonly folios: readonly GrimoireFolio[];
}

// The page has what the query found or, without a query, what to browse.
interface GrimoiresProps {
  readonly query: string;
  readonly browsing: GrimoiresBrowsing | undefined;
  readonly found: GrimoireSearch | undefined;
}

function shownFolios(
  folio: GrimoireFolio | undefined,
  selected: readonly PassageId[] | null,
): PassageSummary[] {
  if (folio === undefined) {
    return [];
  }
  const byId = new Map(folio.passages.map((entry) => [entry.list.id, entry]));
  return (selected ?? folio.defaultPassages).flatMap((id) => {
    const entry = byId.get(id);
    if (entry === undefined) {
      return [];
    }
    return [entry];
  });
}

export type { GrimoireFolio, GrimoiresBrowsing, GrimoiresProps };
export { shownFolios };
