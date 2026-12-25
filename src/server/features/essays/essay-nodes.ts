// The rows of an essay's outline as nodes, and where paragraphs sit among
// them.
import {
  CONTENT,
  type NodeContent,
  type NodeId,
  type NodePlace,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import {
  type StoredCitation,
  toCitation,
} from "@/server/features/essays/citation-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import {
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";

// The fields of a node that make it an outline node.
const NODE_FIELDS = {
  id: outlineNodes.id,
  parentId: outlineNodes.parentId,
  kind: outlineNodes.kind,
  name: outlineNodes.name,
  content: outlineNodes.content,
} as const;

// A node as the essay's pages read it, which show none that are removed.
const SHOWN_NODE_FIELDS = {
  ...NODE_FIELDS,
  version: outlineNodes.version,
} as const;

// A node as a change to the essay reads it.
const STORED_NODE_FIELDS = {
  ...SHOWN_NODE_FIELDS,
  position: outlineNodes.position,
  removal: outlineNodes.removal,
  savedBy: outlineNodes.savedBy,
  updatedAt: outlineNodes.updatedAt,
} as const;

type NodeRow = Row<typeof NODE_FIELDS>;
// The row with its kind, name and content as the outline has them.
type NodeOf<T extends NodeRow> = NodeContent &
  Omit<T, "kind" | "name" | "content">;
type ShownNode = NodeOf<Row<typeof SHOWN_NODE_FIELDS>>;
type ShownParagraph = Extract<ShownNode, { kind: "paragraph" }>;
type StoredNode = NodeOf<Row<typeof STORED_NODE_FIELDS>>;
type StoredParagraph = Extract<StoredNode, { kind: "paragraph" }>;

function outlineNode<T extends NodeRow>({
  kind: storedKind,
  name,
  content,
  ...rest
}: T): NodeOf<T> {
  // Existing rows store sections under the original kind.
  const kind: NodeContent["kind"] =
    storedKind === "topic" ? "section" : storedKind;
  return { ...rest, ...CONTENT.parse({ kind, name, content }) };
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

interface Insertion {
  readonly parentId: NodeId | null;
  // The child of the parent that the new node follows, unless it goes last.
  readonly after: NodeId | undefined;
  // Where the new node goes in essay order.
  readonly index: number;
}

// undefined when the outline doesn't have the place.
function insertion(
  visible: readonly OutlineNode[],
  place: NodePlace,
): Insertion | undefined {
  if (place.kind === "end") {
    return { parentId: null, after: undefined, index: visible.length };
  }
  const anchor = visible.find(({ id }) => id === place.id);
  if (
    anchor === undefined ||
    (place.kind === "inside" && anchor.kind !== "section")
  ) {
    return undefined;
  }
  const descendants = outlineBranch(outlineChildren(visible), anchor.id);
  const index = visible.indexOf(anchor) + descendants.length + 1;
  if (place.kind === "inside") {
    return { parentId: anchor.id, after: undefined, index };
  }
  return { parentId: anchor.parentId, after: anchor.id, index };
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

export type { Insertion, ShownNode, StoredNode, StoredParagraph };
export {
  activeOutline,
  insertion,
  NODE_FIELDS,
  outlineNode,
  paragraphView,
  previousInSection,
  SHOWN_NODE_FIELDS,
  STORED_NODE_FIELDS,
  sectionName,
};
