import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

// Whether the entry's text holds the search, ignoring case and the
// search's surrounding spaces.
function doesEntryMatch(entry: WorksCitedEntry, search: string): boolean {
  return plainText(entry)
    .toLocaleLowerCase()
    .includes(search.trim().toLocaleLowerCase());
}

export { doesEntryMatch };
