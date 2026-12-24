// Values that the reads and writes of Zotero List passages share.
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";

const LINE_BREAKS = /\s+/gu;
// The passage's name when its collection's name makes no passage name.
const FALLBACK_NAME = "Zotero List";

// The passage's name while it follows its collection's.
function passageNameOf(collectionName: string): string {
  const name = collectionName
    .replace(LINE_BREAKS, " ")
    .trim()
    .slice(0, PASSAGE_WORD_MAX)
    .trim();
  return PASSAGE_WORD.safeParse(name).data ?? FALLBACK_NAME;
}

export { passageNameOf };
