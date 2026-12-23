// The rows of an essay's outline as nodes, and where paragraphs sit among
// them.
import type { SQLWrapper } from "drizzle-orm";
import { z } from "zod";
import {
  CONTENT,
  NODE_ID,
  type NodeId,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import {
  type StoredCitation,
  toCitation,
} from "@/server/features/essays/citation-reads.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import {
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";

type Row = typeof outlineNodes.$inferSelect;
type StoredNode = OutlineNode &
  Pick<Row, "position" | "removal" | "version" | "savedBy" | "updatedAt">;
type StoredParagraph = Extract<StoredNode, { kind: "paragraph" }>;
// A node as the essay's pages read it, which show none that are removed.
type ShownNode = OutlineNode & Pick<Row, "version">;
type ShownParagraph = Extract<ShownNode, { kind: "paragraph" }>;

// A node in Postgres's JSON, and the columns that a query reads for it.
const NODE_ROW = z.object({
  id: NODE_ID,
  parentId: NODE_ID.nullable(),
  kind: z.enum(outlineNodes.kind.enumValues),
  name: z.string().nullable(),
  content: z.string().nullable(),
});
const NODE_ROW_COLUMNS: Readonly<Record<string, SQLWrapper>> = {
  id: outlineNodes.id,
  parentId: outlineNodes.parentId,
  kind: outlineNodes.kind,
  name: outlineNodes.name,
  content: outlineNodes.content,
};

function outlineNode(row: z.infer<typeof NODE_ROW>): OutlineNode {
  const { kind: storedKind } = row;
  // Existing rows store sections under the original kind.
  let kind: OutlineNode["kind"] = "section";
  if (storedKind !== "topic") {
    kind = storedKind;
  }
  return {
    ...CONTENT.parse({ ...row, kind }),
    id: row.id,
    parentId: row.parentId,
  };
}

function activeOutline(rows: readonly StoredNode[]): StoredNode[] {
  return outlineBranch(
    outlineChildren(rows.filter(({ removal }) => removal === null)),
    null,
  );
}

function paragraphView(
  node: ShownParagraph,
  section: string | null,
  citations: readonly StoredCitation[],
): ParagraphView {
  return {
    id: node.id,
    section,
    text: node.content,
    version: node.version,
    citations: citations
      .filter(({ id }) => node.content.includes(citationMarker(id)))
      .map(toCitation),
  };
}

// Where a new paragraph goes in essay order: after a node and its branch, at
// the end of a section, or at the end of the essay.
function insertion(
  visible: readonly OutlineNode[],
  {
    after,
    inside,
  }: {
    readonly after?: NodeId | undefined;
    readonly inside?: NodeId | undefined;
  },
): { readonly parentId: NodeId | null; readonly index: number } | undefined {
  const target = after ?? inside;
  if (target === undefined) {
    return { parentId: null, index: visible.length };
  }
  const anchor = visible.find(({ id }) => id === target);
  if (
    anchor === undefined ||
    (inside !== undefined && (after !== undefined || anchor.kind !== "section"))
  ) {
    return undefined;
  }
  const descendants = outlineBranch(outlineChildren(visible), anchor.id);
  let { parentId } = anchor;
  if (inside !== undefined) {
    parentId = anchor.id;
  }
  return {
    parentId,
    index: visible.indexOf(anchor) + descendants.length + 1,
  };
}

function previousInSection<T extends ShownNode>(
  nodes: readonly T[],
  current: T,
): Extract<T, { kind: "paragraph" }> | undefined {
  return nodes
    .slice(0, nodes.indexOf(current))
    .findLast(
      (node): node is Extract<T, { kind: "paragraph" }> =>
        node.kind === "paragraph" && node.parentId === current.parentId,
    );
}

function sectionName(
  nodes: ReadonlyMap<string, OutlineNode>,
  parentId: NodeId | null,
): string | null {
  if (parentId !== null) {
    const parent = nodes.get(parentId);
    if (parent?.kind === "section") {
      return parent.name;
    }
  }
  return null;
}

export type { Row, ShownNode, StoredNode, StoredParagraph };
export {
  activeOutline,
  insertion,
  NODE_ROW,
  NODE_ROW_COLUMNS,
  outlineNode,
  paragraphView,
  previousInSection,
  sectionName,
};
