import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { plainText } from "@/shared/features/zotero/entry-text.ts";

function doesEntryMatch(entry: WorksCitedEntry, search: string): boolean {
  return plainText(entry)
    .toLocaleLowerCase()
    .includes(search.trim().toLocaleLowerCase());
}

export { doesEntryMatch };
