"use client";

import type { JSX, ReactNode } from "react";
import {
  ReorderGroupContext,
  useReorderGroupState,
} from "@/web/base/use-reorder-group.ts";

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
