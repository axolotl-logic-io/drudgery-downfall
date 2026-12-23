import type { CitationText } from "@/domain/features/essays/citation.ts";
import { CITATION_MARKER } from "@/util/features/essays/citation-marker.ts";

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

export { citationParts, paragraphText };
