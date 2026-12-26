"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { JSX, ReactNode } from "react";
import { Button } from "@/client/base/button.tsx";

function DialogActions({
  children,
  sticky,
}: {
  readonly children?: ReactNode;
  readonly sticky?: boolean;
}): JSX.Element {
  let layout =
    "flex flex-col gap-2 border-line-row border-t pt-3 sm:flex-row sm:flex-wrap sm:justify-end";
  if (sticky === true) {
    layout +=
      " tall:sticky tall:bottom-0 tall:z-(--z-sticky-control) tall:-mb-2 tall:bg-surface tall:pb-2";
  }
  return (
    <div
      className={layout}
      data-dialog-actions={sticky === true ? "sticky" : undefined}
    >
      {children}
    </div>
  );
}

function DialogCancel({
  children,
  disabled,
}: {
  readonly children: string;
  readonly disabled?: boolean | undefined;
}): JSX.Element {
  return (
    <Dialog.Close
      render={
        <Button variant="secondary" disabled={disabled}>
          {children}
        </Button>
      }
    />
  );
}

export { DialogActions, DialogCancel };
