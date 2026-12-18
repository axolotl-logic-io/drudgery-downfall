import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import type { GrimoireEntry } from "@/server/reads/grimoires/grimoire-index-store.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type {
  LibraryGrimoire,
  LibraryPassage,
} from "@/server/reads/library/library-search-store.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { MoveGrimoire } from "@/server/reads/passages/passage-move-choices.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";

interface LibraryEntry extends GrimoireEntry {
  readonly activity: string;
  readonly resting: boolean;
}

interface LibraryFolio {
  readonly id: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly defaultPassages: readonly PassageId[];
  readonly today: LocalDate | undefined;
  readonly tallies: TallyGrimoire | undefined;
}

interface LibraryMatch {
  readonly quest: LibraryGrimoire;
  readonly listId: PassageId;
  readonly passage: LibraryPassage | undefined;
  readonly folio: PassageSummary | undefined;
  readonly matches: readonly PassageSummary["contents"][number]["id"][];
  readonly today: LocalDate | undefined;
  readonly tallies: TallyGrimoire | undefined;
  readonly moveGrimoires: readonly MoveGrimoire[];
}

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

function shownFolios(
  folio: LibraryFolio | undefined,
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

export type { LibraryEntry, LibraryFolio, LibraryMatch };
export { NO_MOVE_GRIMOIRES, shownFolios };
