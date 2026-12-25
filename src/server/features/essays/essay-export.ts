import type {
  EssayBlock,
  EssayExport,
  ExportCitation,
} from "@/domain/features/essays/essay-export.ts";
import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { inWorksCitedOrder } from "@/server/features/zotero/api/works-cited.ts";
import { CITATION_MARKER } from "@/util/features/essays/citation-marker.ts";
import {
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";

const SENTENCE_END = /(?<stop>[.!?]+)(?<closing>["'’”»›)\]}]*)$/u;
const CLOSING_QUOTES = /^["'’”»›]+$/u;
const SENTENCE_GOES_ON = /^\s*[\p{Ll}.,;:!?]/u;

function exportParagraph(
  source: string,
  citations: readonly ExportCitation[],
  cite: (citation: ExportCitation) => void,
): string {
  const byId = new Map(citations.map((citation) => [citation.id, citation]));
  const chunks: string[] = [];
  let prose = "";
  let group: string[] = [];
  let start = 0;

  function flush(next: string): void {
    if (group.length === 0) {
      return;
    }
    const trimmed = prose.trimEnd();
    const { stop = "", closing = "" } =
      trimmed.match(SENTENCE_END)?.groups ?? {};
    let end = `${stop}${closing}`;
    let before = trimmed.slice(0, trimmed.length - end.length).trimEnd();
    // MLA style puts a citation after a closing quotation mark and before the
    // full stop. Any other punctuation belongs to the quotation, and stays.
    // Prose that goes on with the sentence needs no full stop there.
    if (CLOSING_QUOTES.test(closing)) {
      before = stop === "." ? `${before}${closing}` : trimmed;
      end = SENTENCE_GOES_ON.test(next) ? "" : ".";
    }
    if (before !== "") {
      chunks.push(before, " ");
    }
    chunks.push(`(${group.join("; ")})`, end);
    prose = "";
    group = [];
  }

  for (const { 0: marker, index } of source.matchAll(CITATION_MARKER)) {
    const between = source.slice(start, index);
    start = index + marker.length;
    if (between.trim() !== "") {
      flush(between);
    }
    prose += between;
    const citation = byId.get(marker.slice(1, -1).toLowerCase());
    // A marker whose citation is gone leaves nothing in the text.
    if (citation === undefined) {
      continue;
    }
    group.push((citation.ownText ?? citation.defaultText).trim());
    cite(citation);
  }
  const rest = source.slice(start);
  if (group.length === 0) {
    chunks.push(prose);
  } else {
    flush(rest);
  }
  chunks.push(rest);
  return chunks.join("").trim();
}

function flattenEssay(
  title: string,
  nodes: readonly OutlineNode[],
  citations: ReadonlyMap<string, readonly ExportCitation[]>,
): EssayExport {
  const outline = outlineBranch(outlineChildren(nodes), null);
  const written = new Set<NodeId>();
  for (const node of outline.toReversed()) {
    if (
      node.parentId !== null &&
      (node.kind === "paragraph" || written.has(node.id))
    ) {
      written.add(node.parentId);
    }
  }

  const omitted: string[] = [];
  const body: EssayBlock[] = [];
  const depths = new Map<NodeId, number>();
  const cited: ExportCitation[] = [];
  for (const node of outline) {
    if (node.kind === "paragraph") {
      body.push({
        id: node.id,
        kind: "paragraph",
        text: exportParagraph(
          node.content,
          citations.get(node.id) ?? [],
          (citation) => {
            cited.push(citation);
          },
        ),
      });
    } else if (written.has(node.id)) {
      let depth = 1;
      if (node.parentId !== null) {
        depth += depths.get(node.parentId) ?? 0;
      }
      depths.set(node.id, depth);
      body.push({ id: node.id, kind: "section", depth, text: node.name });
    } else {
      omitted.push(node.name);
    }
  }

  const works = new Map<string, WorksCitedEntry>();
  for (const { workKey, entry } of cited) {
    if (!works.has(workKey)) {
      works.set(workKey, entry);
    }
  }
  return {
    title,
    body,
    omitted,
    worksCited: inWorksCitedOrder(
      Array.from(works, ([key, entry]) => ({ key, entry })),
    ),
  };
}

export { flattenEssay };
