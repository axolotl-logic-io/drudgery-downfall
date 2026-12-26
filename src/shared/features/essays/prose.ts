import { CITATION_MARKER } from "@/shared/features/essays/citation-marker.ts";

const WORD =
  /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
const PREVIEW_WORDS = 9;
const SPACE = /\s+/u;

function wordCount(content: string): number {
  return content.replace(CITATION_MARKER, " ").match(WORD)?.length ?? 0;
}

function prosePreview(text: string): string {
  const words = text.trim().split(SPACE);
  const start = words.slice(0, PREVIEW_WORDS).join(" ");
  if (words.length > PREVIEW_WORDS) {
    return `${start}…`;
  }
  return start;
}

export { prosePreview, wordCount };
