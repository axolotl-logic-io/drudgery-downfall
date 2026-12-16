import {
  type Destination,
  moveOutline,
  type NodeId,
  type OutlineNode,
  outlineBranch,
  outlineChildren,
  wordCount,
} from "@/essays/outline.ts";
import { ESSAY_COPY as COPY } from "@/ui/copy/essay.ts";

// What the page says when the server refuses an outline change.
const OUTLINE_PROBLEMS: Readonly<
  Record<"unavailable" | "destination" | "cycle" | "invalid", string>
> = {
  unavailable: COPY.unavailable,
  destination: COPY.destinationMissing,
  cycle: COPY.cycle,
  invalid: COPY.invalid,
};

type OutlineDialogMode =
  | {
      readonly kind: "topic";
      readonly after?: NodeId | undefined;
      readonly inside?: NodeId | undefined;
    }
  | { readonly kind: "rename" | "move"; readonly node: OutlineNode };

interface OutlineRow {
  readonly node: OutlineNode;
  readonly depth: number;
  readonly words: number;
}

function outlineView(
  nodes: readonly OutlineNode[],
  folded: ReadonlySet<string>,
): {
  readonly rows: readonly OutlineRow[];
  readonly words: number;
  readonly paragraphs: number;
} {
  const wordsByNode = new Map<NodeId | null, number>();
  let paragraphs = 0;
  for (const node of nodes.toReversed()) {
    let words = wordsByNode.get(node.id) ?? 0;
    if (node.kind === "paragraph") {
      words = wordCount(node.content);
      paragraphs += 1;
    }
    wordsByNode.set(node.id, words);
    wordsByNode.set(
      node.parentId,
      (wordsByNode.get(node.parentId) ?? 0) + words,
    );
  }
  const depths = new Map<NodeId | null, number>([[null, -1]]);
  const rows: OutlineRow[] = [];
  for (const node of nodes) {
    const parentDepth = depths.get(node.parentId);
    if (parentDepth !== undefined) {
      const depth = parentDepth + 1;
      rows.push({ node, depth, words: wordsByNode.get(node.id) ?? 0 });
      if (!folded.has(node.id)) {
        depths.set(node.id, depth);
      }
    }
  }
  return { rows, words: wordsByNode.get(null) ?? 0, paragraphs };
}

function siblingMove(
  nodes: readonly OutlineNode[],
  node: OutlineNode,
  direction: "up" | "down",
): Destination | undefined {
  const siblings = nodes.filter(({ parentId }) => parentId === node.parentId);
  const index = siblings.indexOf(node);
  if (direction === "up" && index > 0) {
    return { parentId: node.parentId, before: siblings[index - 1]?.id };
  }
  if (direction === "down" && index < siblings.length - 1) {
    return { parentId: node.parentId, before: siblings[index + 2]?.id };
  }
  return undefined;
}

function movePreview(
  nodes: readonly OutlineNode[],
  id: NodeId,
  to: Destination,
): readonly OutlineNode[] {
  const move = moveOutline(nodes, id, to);
  if (typeof move !== "string") {
    const ordered = outlineBranch(outlineChildren(move), null);
    if (ordered.length === nodes.length) {
      return ordered;
    }
  }
  return nodes;
}

export type { OutlineDialogMode, OutlineRow };
export { movePreview, OUTLINE_PROBLEMS, outlineView, siblingMove };
