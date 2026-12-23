// Values that the reads and writes of Zotero List passages share.
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";

const LINE_BREAKS = /\s+/gu;
// The list's name when its collection's name makes no list name.
const FALLBACK_NAME = "Zotero List";
const PASSAGE_NAME_MAX = 80;

function orUndefined<T>(value: T | null): T | undefined {
  if (value === null) {
    return undefined;
  }
  return value;
}

// The list's name while it follows its collection's.
function passageNameOf(collectionName: string): string {
  const name = collectionName
    .replace(LINE_BREAKS, " ")
    .trim()
    .slice(0, PASSAGE_NAME_MAX)
    .trim();
  return PASSAGE_WORD.safeParse(name).data ?? FALLBACK_NAME;
}

export { orUndefined, passageNameOf };
