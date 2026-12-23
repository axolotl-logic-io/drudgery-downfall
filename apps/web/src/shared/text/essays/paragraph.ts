import type { CitationText } from "@/domain/features/essays/citation.ts";
import { NODE_ID, PARAGRAPH_TEXT } from "@/domain/features/essays/outline.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import { CITATION_MARKER } from "@/shared/text/essays/citation-marker.ts";

function parseParagraphTarget(
  paragraph: unknown,
  after: unknown,
  inside: unknown,
): ParagraphTarget | undefined {
  if (paragraph === "new") {
    const anchor = NODE_ID.safeParse(after).data;
    const section = NODE_ID.safeParse(inside).data;
    if (
      (after === undefined || anchor !== undefined) &&
      (inside === undefined || section !== undefined) &&
      (anchor === undefined || section === undefined)
    ) {
      return { after: anchor, inside: section };
    }
    return undefined;
  }
  const id = NODE_ID.safeParse(paragraph).data;
  if (id !== undefined) {
    return { id };
  }
  return undefined;
}

const LINE_END = /\r\n?/gu;
const BLANK_LINE = /\n[^\S\n]*\n\s*/u;

function splitParagraphs(text: string): string[] | undefined {
  const paragraphs = text
    .replace(LINE_END, "\n")
    .split(BLANK_LINE)
    .map((part) => part.trim())
    .filter(Boolean);
  return PARAGRAPH_TEXT.array().safeParse(paragraphs).data;
}

function citationParts(
  text: string,
  citations: readonly CitationText[],
): { readonly text: string; readonly marker?: string }[] {
  const labels = new Map(citations.map(({ id, text: label }) => [id, label]));
  const parts: { text: string; marker?: string }[] = [];
  let start = 0;
  for (const match of text.matchAll(CITATION_MARKER)) {
    const { 0: marker, index } = match;
    const label = labels.get(marker.slice(1, -1).toLowerCase()) ?? "…";
    parts.push(
      { text: text.slice(start, index) },
      { text: `[${label}]`, marker },
    );
    start = index + marker.length;
  }
  parts.push({ text: text.slice(start) });
  return parts;
}

function paragraphText(paragraph: {
  readonly text: string;
  readonly citations: readonly CitationText[];
}): string {
  return citationParts(paragraph.text, paragraph.citations)
    .map(({ text }) => text)
    .join("");
}

export { citationParts, paragraphText, parseParagraphTarget, splitParagraphs };
