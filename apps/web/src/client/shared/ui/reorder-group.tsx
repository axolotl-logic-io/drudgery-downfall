"use client";

import type { JSX, ReactNode } from "react";
import {
  ReorderGroupContext,
  useReorderGroupState,
} from "@/client/hooks/use-reorder-group.ts";

// Lets a row be dragged from one ReorderableList with a zone in it to
// another, such as a task from one pinned passage to another. A drag over
// another list's zone shows where the row would land there.
function ReorderGroup({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <ReorderGroupContext value={useReorderGroupState()}>
      {children}
    </ReorderGroupContext>
  );
}

export { ReorderGroup };
