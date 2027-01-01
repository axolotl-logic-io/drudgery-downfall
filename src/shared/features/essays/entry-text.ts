import type { EntryRun } from "@/domain/features/essays/works-cited.ts";

function plainText(entry: readonly EntryRun[]): string {
  return entry.map(({ text }) => text).join("");
}

export { plainText };
