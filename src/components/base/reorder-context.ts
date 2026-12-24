"use client";

import { createContext } from "react";
import type {
  Drop,
  Point,
  TileEdge,
} from "@/components/base/placement-target.ts";

interface ReorderTile {
  readonly id: string;
  readonly label: string;
}

type Direction = "up" | "down";

interface Drag {
  readonly id: string;
  readonly destination?: Drop | undefined;
}

interface Reorder {
  readonly drag: Drag | undefined;
  readonly selected: string | undefined;
  readonly tiles: readonly ReorderTile[];
  readonly select?: ((id: string) => void) | undefined;
  readonly placeTile: (target: string, edge: TileEdge) => void;
  readonly closePlacement: () => void;
  readonly start: (id: string) => void;
  readonly move: (point: Point) => void;
  readonly drop: (point: Point) => void;
  readonly cancel: () => void;
  readonly keyboard: (id: string, direction: Direction) => void;
}

// What a ReorderableList gives the items and handles in it: undefined while
// the list takes no moves.
const ReorderContext = createContext<Reorder | undefined>(undefined);
ReorderContext.displayName = "Reorder";

export type { Direction, Drag, Reorder, ReorderTile };
export { ReorderContext };
