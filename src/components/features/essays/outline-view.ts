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
  // Where Move up and Move down put the node, unless it is first or last.
  readonly up: Destination | undefined;
  readonly down: Destination | undefined;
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
          index < siblings.length - 1
            ? { parentId, before: siblings[index + 2]?.id }
            : undefined,
      });
    }
  }
  return moves;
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
  const moves = siblingMoves(nodes);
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
  return { rows, words, paragraphs: paragraphCounts.get(null) ?? 0 };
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
export { foldsShowing, movePreview, outlineProblem, outlineView };
