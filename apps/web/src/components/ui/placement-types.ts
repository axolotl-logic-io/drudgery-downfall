type TreeEdge = "before" | "after" | "inside";

interface ReorderTile {
  readonly id: string;
  readonly label: string;
}

export type { ReorderTile, TreeEdge };
