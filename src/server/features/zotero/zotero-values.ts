import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";

const LINE_BREAKS = /\s+/gu;
const FALLBACK_NAME = "Zotero List";

function passageNameOf(collectionName: string): string {
  const name = collectionName
    .replace(LINE_BREAKS, " ")
    .trim()
    .slice(0, PASSAGE_WORD_MAX)
    .trim();
  return PASSAGE_WORD.safeParse(name).data ?? FALLBACK_NAME;
}

export { passageNameOf };
