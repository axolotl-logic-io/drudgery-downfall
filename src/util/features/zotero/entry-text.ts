import type { EntryRun } from "@/domain/features/zotero/zotero.ts";

function plainText(entry: readonly EntryRun[]): string {
  return entry.map(({ text }) => text).join("");
}

export { plainText };
