import type {
  Destination,
  NodeId,
  NodePlace,
  OutlineNode,
} from "@/domain/features/essays/outline.ts";
import { moveOutline, outlineBranch, outlineChildren } from "@/shared/features/essays/outline.ts";
import { wordCount } from "@/shared/features/essays/prose.ts";

type OutlineDialogMode =
  | { readonly kind: "section"; readonly place: NodePlace }
  | { readonly kind: "rename" | "move"; readonly node: OutlineNode };

interface OutlineRow {
  readonly node: OutlineNode;
  readonly depth: number;
  readonly count: number;
  readonly up: Destination | undefined;
  readonly down: Destination | undefined;
}

function depthsInView(
  nodes: readonly OutlineNode[],
  folded: ReadonlySet<string>,
): ReadonlyMap<NodeId, number> {
  const depths = new Map<NodeId, number>();
  for (const { id, parentId } of nodes) {
    if (parentId === null) {
      depths.set(id, 0);
    } else if (!folded.has(parentId)) {
      const parentDepth = depths.get(parentId);
      if (parentDepth !== undefined) {
        depths.set(id, parentDepth + 1);
      }
    }
  }
  return depths;
}

function siblingMoves(
  nodes: readonly OutlineNode[],
): ReadonlyMap<NodeId, Pick<OutlineRow, "up" | "down">> {
  const moves = new Map<NodeId, Pick<OutlineRow, "up" | "down">>();
  for (const [parentId, siblings] of outlineChildren(nodes)) {
    for (const [index, { id }] of siblings.entries()) {
      const previous = siblings[index - 1];
      moves.set(id, {
        up: previous && { parentId, before: previous.id },
        down:
          index < siblings.length - 1 ? { parentId, before: siblings[index + 2]?.id } : undefined,
      });
    }
  }
  return moves;
}

function outlineRows(
  nodes: readonly OutlineNode[],
  folded: ReadonlySet<string>,
): readonly OutlineRow[] {
  const paragraphCounts = new Map<NodeId | null, number>();
  for (const node of nodes.toReversed()) {
    let paragraphs = paragraphCounts.get(node.id) ?? 0;
    if (node.kind === "paragraph") {
      paragraphs = 1;
    }
    paragraphCounts.set(node.parentId, (paragraphCounts.get(node.parentId) ?? 0) + paragraphs);
  }
  const moves = siblingMoves(nodes);
  const depths = depthsInView(nodes, folded);
  const rows: OutlineRow[] = [];
  for (const node of nodes) {
    let count = paragraphCounts.get(node.id) ?? 0;
    if (node.kind === "paragraph") {
      count = wordCount(node.content);
    }
    const depth = depths.get(node.id);
    if (depth !== undefined) {
      rows.push({
        node,
        depth,
        count,
        up: undefined,
        down: undefined,
        ...moves.get(node.id),
      });
    }
  }
  return rows;
}

/** The paragraph at a chance from 0 up to 1. Each paragraph has an equal share. */
function paragraphAt(nodes: readonly OutlineNode[], chance: number): NodeId | undefined {
  const paragraphs = nodes.filter(({ kind }) => kind === "paragraph");
  return paragraphs[Math.floor(chance * paragraphs.length)]?.id;
}

function movePreview(
  nodes: readonly OutlineNode[],
  id: NodeId,
  to: Destination,
): readonly OutlineNode[] {
  const move = moveOutline(nodes, id, to);
  if (move.kind === "moved") {
    const ordered = outlineBranch(outlineChildren(move.rows), null);
    if (ordered.length === nodes.length) {
      return ordered;
    }
  }
  return nodes;
}

function foldsShowing(
  folded: ReadonlySet<string>,
  nodes: readonly OutlineNode[],
  parentId: NodeId | null,
): ReadonlySet<string> {
  const next = new Set(folded);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (let parent = parentId; parent !== null; parent = byId.get(parent)?.parentId ?? null) {
    next.delete(parent);
  }
  return next;
}

export type { OutlineDialogMode, OutlineRow };
export { foldsShowing, movePreview, outlineRows, paragraphAt };
