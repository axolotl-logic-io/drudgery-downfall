import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type {
  OutlineAnswer,
  OutlineResult,
} from "@/domain/features/essays/essay-outline.ts";
import type {
  Destination,
  NodeId,
  OutlineNode,
} from "@/domain/features/essays/outline.ts";
import {
  moveOutline,
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";
import { wordCount } from "@/util/features/essays/prose.ts";

const OUTLINE_PROBLEMS: Readonly<
  Record<Exclude<OutlineResult["kind"], "saved">, string>
> = {
  unavailable: COPY.nodeUnavailable,
  destination: COPY.destinationMissing,
  cycle: COPY.cycle,
};

// What the page says when an outline change is refused.
function outlineProblem(
  answer: Exclude<OutlineAnswer, { readonly kind: "saved" }>,
): string {
  return answer.kind === "refused"
    ? answer.text
    : OUTLINE_PROBLEMS[answer.kind];
}

type OutlineDialogMode =
  | {
      readonly kind: "section";
      readonly after?: NodeId | undefined;
      readonly inside?: NodeId | undefined;
    }
  | { readonly kind: "rename" | "move"; readonly node: OutlineNode };

interface OutlineRow {
  readonly node: OutlineNode;
  readonly depth: number;
  readonly count: number;
}

// How deep each node in view sits. Everything below a folded node is out of
// view, so it has no depth. The nodes list every parent before its children.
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

function outlineView(
  nodes: readonly OutlineNode[],
  folded: ReadonlySet<string>,
): {
  readonly rows: readonly OutlineRow[];
  readonly words: number;
  readonly paragraphs: number;
} {
  const paragraphCounts = new Map<NodeId | null, number>();
  for (const node of nodes.toReversed()) {
    let paragraphs = paragraphCounts.get(node.id) ?? 0;
    if (node.kind === "paragraph") {
      paragraphs = 1;
    }
    paragraphCounts.set(
      node.parentId,
      (paragraphCounts.get(node.parentId) ?? 0) + paragraphs,
    );
  }
  const depths = depthsInView(nodes, folded);
  const rows: OutlineRow[] = [];
  let words = 0;
  for (const node of nodes) {
    let count = paragraphCounts.get(node.id) ?? 0;
    if (node.kind === "paragraph") {
      count = wordCount(node.content);
      words += count;
    }
    const depth = depths.get(node.id);
    if (depth !== undefined) {
      rows.push({ node, depth, count });
    }
  }
  return { rows, words, paragraphs: paragraphCounts.get(null) ?? 0 };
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

// The folds with a section and every section around it open.
function foldsShowing(
  folded: ReadonlySet<string>,
  nodes: readonly OutlineNode[],
  parentId: NodeId | null,
): ReadonlySet<string> {
  const next = new Set(folded);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (
    let parent = parentId;
    parent !== null;
    parent = byId.get(parent)?.parentId ?? null
  ) {
    next.delete(parent);
  }
  return next;
}

export type { OutlineDialogMode, OutlineRow };
export { foldsShowing, movePreview, outlineProblem, outlineView, siblingMove };
