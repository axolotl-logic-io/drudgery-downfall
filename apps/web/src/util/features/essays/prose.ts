import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import { CITATION_MARKER } from "@/util/features/essays/citation-marker.ts";

const WORD =
  /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
const PREVIEW_WORDS = 9;
const SPACE = /\s+/u;

function prose(content: string): string {
  return content.replace(CITATION_MARKER, " ");
}

function wordCount(content: string): number {
  return prose(content).match(WORD)?.length ?? 0;
}

function nodeLabel(node: OutlineNode): string {
  if (node.kind === "section") {
    return node.name;
  }
  return prosePreview(prose(node.content));
}

function prosePreview(text: string): string {
  const words = text.trim().split(SPACE);
  const start = words.slice(0, PREVIEW_WORDS).join(" ");
  if (words.length > PREVIEW_WORDS) {
    return `${start}…`;
  }
  return start;
}

export { nodeLabel, prosePreview, wordCount };
