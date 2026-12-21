// The Grimoires page's folios and matches as the page shows them, with each
// list's summary as the Overview shows it.
import type { GrimoirePin } from "@/shared/contracts/grimoires/grimoire-pin.ts";
import type {
  GrimoireSearchGrimoire,
  GrimoireSearchPassage,
} from "@/shared/contracts/grimoires/grimoire-search.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { GrimoireListEntry } from "@/shared/domain/grimoires/grimoire-list.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";

interface GrimoireFolio {
  readonly id: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly defaultPassages: readonly PassageId[];
  readonly today: LocalDate | undefined;
  readonly tallies: TallyGrimoire | undefined;
}

interface GrimoireSearchMatch {
  readonly quest: GrimoireSearchGrimoire;
  readonly listId: PassageId;
  readonly passage: GrimoireSearchPassage | undefined;
  readonly folio: PassageSummary | undefined;
  readonly matches: readonly PassageSummary["contents"][number]["id"][];
  readonly today: LocalDate | undefined;
  readonly tallies: TallyGrimoire | undefined;
  readonly moveGrimoires: readonly MoveGrimoire[];
}

interface GrimoiresProps {
  readonly entries: readonly GrimoireListEntry[];
  readonly needsLife?: boolean;
  readonly pins: readonly GrimoirePin[];
  readonly folios: readonly GrimoireFolio[];
  readonly query: string;
  readonly matches: readonly GrimoireSearchMatch[];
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

export type { GrimoireFolio, GrimoireSearchMatch, GrimoiresProps };
export { shownFolios };
