// One of a quest's lists as its Overview shows it, and the size the
// Overview gives it.
import type { Route } from "next";
import { shownItems } from "@/components/passage-filters.ts";
import type { outlineSummary } from "@/essays/outline.ts";
import type { PassageId } from "@/passages/passage.ts";
import type { Passage } from "@/passages/passage-store.ts";
import type { Spell } from "@/passages/spell-store.ts";
import type { LocalDate } from "@/streaks/streaks.ts";
import { ESSAY_COPY } from "@/ui/copy/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/ui/copy/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/ui/copy/zotero.ts";
import { splitReferences } from "@/zotero/reference-view.ts";
import type { ZoteroReferenceSummary } from "@/zotero/zotero-passage-store.ts";

// One of the quest's lists, with what it holds and where it opens.
interface PassageSummary {
  readonly list: Passage;
  // Every list item of an item list, done tasks and past dates too.
  readonly contents: readonly Spell[];
  readonly href: Route;
  // The list's references, when it is a Zotero Collection list.
  readonly zotero?: readonly ZoteroReferenceSummary[] | undefined;
  readonly essay?: ReturnType<typeof outlineSummary> | undefined;
}

// Pins or unpins a list on its quest's Overview, for everyone in the quest.
type PinChanger = (list: PassageId, pinned: boolean) => void;

// The list's size beside its name: an essay's word count, a Zotero
// Collection list's references outside Buried, and an item list's size as
// its pinned section counts it.
function passageSize(
  { list, contents, zotero, essay }: PassageSummary,
  today: LocalDate | undefined,
): string {
  if (essay !== undefined) {
    return ESSAY_COPY.words(essay.words);
  }
  if (zotero !== undefined) {
    return ZOTERO_COPY.list.count(splitReferences(zotero).open.length);
  }
  return GRIMOIRE_OVERVIEW_COPY.passageSize(
    list.type,
    shownItems(list, contents, today).length,
  );
}

export type { PassageSummary, PinChanger };
export { passageSize };
