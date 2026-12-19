"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { JSX, ReactNode } from "react";
import { Button } from "@/client/shared/ui/button.tsx";

function DialogActions({
  children,
  sticky,
}: {
  readonly children?: ReactNode;
  readonly sticky?: boolean;
}): JSX.Element {
  let layout =
    "flex flex-col gap-2 border-line/30 border-t pt-3 sm:flex-row sm:flex-wrap sm:justify-end";
  if (sticky === true) {
    layout += " sticky bottom-0 z-(--z-sticky-control) bg-surface";
  }
  return <div className={layout}>{children}</div>;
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
