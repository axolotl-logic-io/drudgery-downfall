import type { EntryRun } from "@/domain/features/zotero/zotero.ts";

// The entry's text without its italics.
function plainText(entry: readonly EntryRun[]): string {
  return entry.map(({ text }) => text).join("");
}

export { plainText };
