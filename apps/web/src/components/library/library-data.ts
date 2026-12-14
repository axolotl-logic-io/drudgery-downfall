import type { FolioList } from "@/components/folio-list.ts";
import type { QuestId } from "@/ids.ts";
import type {
  LibraryPassage,
  LibraryQuest,
} from "@/library/library-search-store.ts";
import type { ListId } from "@/lists/list.ts";
import type { MoveQuest } from "@/lists/list-move-choices.ts";
import type { QuestEntry } from "@/quests/quest-index-store.ts";
import type { LocalDate } from "@/streaks/streaks.ts";
import type { TallyQuest } from "@/tallies/tally.ts";

interface LibraryEntry extends QuestEntry {
  readonly activity: string;
  readonly resting: boolean;
}

interface LibraryFolio {
  readonly id: QuestId;
  readonly lists: readonly FolioList[];
  readonly defaultLists: readonly ListId[];
  readonly today: LocalDate | undefined;
  readonly tallies: TallyQuest | undefined;
}

interface LibraryMatch {
  readonly quest: LibraryQuest;
  readonly listId: ListId;
  readonly passage: LibraryPassage | undefined;
  readonly folio: FolioList | undefined;
  readonly matches: readonly FolioList["contents"][number]["id"][];
  readonly today: LocalDate | undefined;
  readonly tallies: TallyQuest | undefined;
  readonly moveQuests: readonly MoveQuest[];
}

const NO_MOVE_QUESTS: readonly MoveQuest[] = [];

function shownFolios(
  folio: LibraryFolio | undefined,
  selected: readonly ListId[] | null,
): FolioList[] {
  if (folio === undefined) {
    return [];
  }
  const byId = new Map(folio.lists.map((entry) => [entry.list.id, entry]));
  return (selected ?? folio.defaultLists).flatMap((id) => {
    const entry = byId.get(id);
    if (entry === undefined) {
      return [];
    }
    return [entry];
  });
}

export type { LibraryEntry, LibraryFolio, LibraryMatch };
export { NO_MOVE_QUESTS, shownFolios };
