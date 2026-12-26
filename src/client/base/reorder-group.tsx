"use client";

import type { JSX, ReactNode } from "react";
import {
  ReorderGroupContext,
  useReorderGroupState,
} from "@/client/shared/use-reorder-group.ts";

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
