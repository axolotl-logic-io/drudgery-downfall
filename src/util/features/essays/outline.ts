import type {
  Destination,
  NodeId,
  OutlineNode,
} from "@/domain/features/essays/outline.ts";
import { wordCount } from "@/util/features/essays/prose.ts";

// Index the ordered outline by parent. Rows with an unreachable parent
// (including descendants of a removed section) stay out of the outline.
function outlineChildren<T extends { readonly parentId: NodeId | null }>(
  nodes: readonly T[],
): Map<NodeId | null, T[]> {
  return Map.groupBy(nodes, ({ parentId }) => parentId);
}

function outlineBranch<T extends { readonly id: NodeId }>(
  children: ReadonlyMap<NodeId | null, readonly T[]>,
  parentId: NodeId | null,
): T[] {
  // pop takes the last node, so siblings wait from last to first.
  function childrenLastFirst(id: NodeId | null): T[] {
    return (children.get(id) ?? []).toReversed();
  }
  const branch: T[] = [];
  const pending = childrenLastFirst(parentId);
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    branch.push(node);
    for (const child of childrenLastFirst(node.id)) {
      pending.push(child);
    }
  }
  return branch;
}

// The returned rows keep sibling order, including rows hidden by removal.
function moveOutline<
  T extends OutlineNode & { readonly removal?: string | null },
>(
  nodes: readonly T[],
  id: NodeId,
  { parentId, before }: Destination,
):
  | { readonly kind: "moved"; readonly rows: readonly T[] }
  | { readonly kind: "unchanged" | "missing" | "destination" | "cycle" } {
  const visible = outlineChildren(
    nodes.filter(({ removal }) => removal === undefined || removal === null),
  );
  const active = new Map(
    outlineBranch(visible, null).map((each) => [each.id, each]),
  );
  const node = active.get(id);
  if (node === undefined) {
    return { kind: "missing" };
  }
  if (
    parentId === id ||
    outlineBranch(visible, id).some((child) => child.id === parentId)
  ) {
    return { kind: "cycle" };
  }
  if (
    (parentId !== null && active.get(parentId)?.kind !== "section") ||
    (before !== undefined && active.get(before)?.parentId !== parentId)
  ) {
    return { kind: "destination" };
  }
  // Look past other branches, but keep removed siblings in the order for Undo.
  const next = nodes
    .slice(nodes.indexOf(node) + 1)
    .find((each) => each.parentId === parentId);
  if (before === id || (node.parentId === parentId && next?.id === before)) {
    return { kind: "unchanged" };
  }
  const ordered = nodes.filter((each) => each.id !== id);
  const anchor = ordered.findIndex((each) => each.id === before);
  if (anchor === -1) {
    ordered.push({ ...node, parentId });
  } else {
    ordered.splice(anchor, 0, { ...node, parentId });
  }
  return { kind: "moved", rows: ordered };
}

function outlineSummary(nodes: readonly OutlineNode[]): {
  readonly words: number;
  readonly paragraphs: number;
  readonly sections: readonly string[];
} {
  let words = 0;
  let paragraphs = 0;
  const sections: string[] = [];
  for (const node of nodes) {
    if (node.kind === "paragraph") {
      words += wordCount(node.content);
      paragraphs += 1;
    } else if (node.parentId === null) {
      sections.push(node.name);
    }
  }
  return { words, paragraphs, sections };
}

export { moveOutline, outlineBranch, outlineChildren, outlineSummary };
