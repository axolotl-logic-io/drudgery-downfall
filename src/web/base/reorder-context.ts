"use client";

import { createContext } from "react";
import type { Drop, Point } from "@/web/base/placement-target.ts";

type Direction = "up" | "down";

interface Drag {
  readonly id: string;
  readonly destination?: Drop | undefined;
}

interface Reorder {
  readonly drag: Drag | undefined;
  readonly start: (id: string) => void;
  readonly move: (point: Point) => void;
  readonly drop: () => void;
  readonly cancel: () => void;
  readonly keyboard: (id: string, direction: Direction) => void;
}

const ReorderContext = createContext<Reorder | undefined>(undefined);
ReorderContext.displayName = "Reorder";

export type { Direction, Drag, Reorder };
export { ReorderContext };
