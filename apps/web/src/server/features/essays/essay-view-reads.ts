// The views that an essay's pages, panel and header make of its content
// (essay-content-reads.ts), so that one read serves them all.

import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import type { EssayOutline } from "@/domain/features/essays/essay-outline.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import type {
  ParagraphEditorView,
  ParagraphTarget,
} from "@/domain/features/essays/paragraph.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { toCitation } from "@/server/features/essays/citation-reads.ts";
import type { EssayContent } from "@/server/features/essays/essay-content-reads.ts";
import { flattenEssay } from "@/server/features/essays/essay-export.ts";
import {
  insertion,
  paragraphView,
  previousInSection,
  type ShownNode,
  sectionName,
} from "@/server/features/essays/essay-nodes.ts";
import { CITATION_MARKER } from "@/util/features/essays/citation-marker.ts";
import {
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";
import { paragraphText } from "@/util/features/essays/paragraph.ts";
import { prosePreview } from "@/util/features/essays/prose.ts";
import { datesUpTo } from "@/util/shared/local-date.ts";

// The nodes in outline order. A removed section hides its descendants even
// though their own rows stay.
function visibleNodes({ nodes }: EssayContent): ShownNode[] {
  return outlineBranch(outlineChildren(nodes), null);
}

function essayOutline(content: EssayContent): EssayOutline {
  const visible = visibleNodes(content);
  const byNode = Map.groupBy(content.citations, ({ nodeId }) => nodeId);
  const previews = Object.fromEntries(
    visible.flatMap((node) => {
      if (node.kind !== "paragraph" || !node.content.match(CITATION_MARKER)) {
        return [];
      }
      const citations = (byNode.get(node.id) ?? []).map(
        ({ id, ownText, defaultText }) => ({
          id,
          text: ownText ?? defaultText,
        }),
      );
      return [
        [
          node.id,
          paragraphText({ text: prosePreview(node.content), citations }),
        ],
      ];
    }),
  );
  const shown = new Set(visible.map(({ id }) => id));
  return {
    nodes: visible.map(({ version, ...node }) => node),
    lastEdited: content.edited.find((id) => shown.has(id)),
    wordGoal: content.wordGoal,
    previews,
  };
}

function essayExport(title: string, content: EssayContent): EssayExport {
  const citations = Map.groupBy(
    content.citations.map((row) => ({
      ...toCitation(row),
      workKey: row.workKey,
      nodeId: row.nodeId,
    })),
    ({ nodeId }) => nodeId,
  );
  return flattenEssay(title, content.nodes, citations);
}

// The editor of the target paragraph or of a new one, or undefined when the
// essay no longer has the paragraph or the place.
function paragraphEditor(
  content: EssayContent,
  target: ParagraphTarget,
): ParagraphEditorView | undefined {
  const visible = visibleNodes(content);
  const byId = new Map(content.nodes.map((node) => [node.id, node]));
  const byParagraph = Map.groupBy(content.citations, ({ nodeId }) => nodeId);
  const paragraphs = visible.flatMap((node) => {
    if (node.kind !== "paragraph") {
      return [];
    }
    return [
      paragraphView(
        node,
        sectionName(byId, node.parentId),
        byParagraph.get(node.id) ?? [],
      ),
    ];
  });
  const sections = visible.flatMap((node): OutlineNode[] => {
    if (node.kind !== "section") {
      return [];
    }
    const { id, kind, parentId, name } = node;
    return [{ id, kind, parentId, name }];
  });
  const common = { paragraphs, collections: content.collections, sections };
  if ("id" in target) {
    const node = byId.get(target.id);
    const index = paragraphs.findIndex(({ id }) => id === target.id);
    const current = paragraphs[index];
    if (node?.kind !== "paragraph" || current === undefined) {
      return undefined;
    }
    return {
      ...common,
      index,
      current,
      section: current.section,
      sectionId: node.parentId,
      canJoin: previousInSection(visible, node) !== undefined,
    };
  }
  const place = insertion(visible, target);
  if (place === undefined) {
    return undefined;
  }
  return {
    ...common,
    current: undefined,
    canJoin: false,
    index: visible
      .slice(0, place.index)
      .filter(({ kind }) => kind === "paragraph").length,
    section: sectionName(byId, place.parentId),
    sectionId: place.parentId,
  };
}

// The essay's words and goal, as its side panel shows them.
function essayTools(
  { id, name }: Pick<Passage, "id" | "name">,
  content: EssayContent,
): EssayToolsView {
  const { today, wordGoal, days } = content;
  const totals = new Map(days.map(({ date, total }) => [date, total]));
  return {
    id,
    title: name,
    today,
    count: days.reduce((sum, { total }) => sum + total, 0),
    wordGoal,
    paragraphCount: visibleNodes(content).filter(
      ({ kind }) => kind === "paragraph",
    ).length,
    days: datesUpTo(today, TALLY_DAYS).map((date) => ({
      date,
      total: totals.get(date) ?? 0,
    })),
  };
}

export { essayExport, essayOutline, essayTools, paragraphEditor };
