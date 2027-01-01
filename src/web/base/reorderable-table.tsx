"use client";

import { type ComponentPropsWithoutRef, type JSX, type ReactNode, use, useRef } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { ReorderContext } from "@/web/base/reorder-context.ts";
import { type ReorderOptions, useReorder } from "@/web/base/use-reorder.ts";

/** A table whose rows people can put in another order. */
function ReorderableTable({
  label,
  head,
  children,
  onMove,
}: Required<Pick<ReorderOptions, "onMove">> & {
  readonly label: string;
  readonly head: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const rowsRef = useRef<HTMLTableSectionElement>(null);
  const { reorder, announcement } = useReorder(rowsRef, { onMove });
  return (
    <ReorderContext value={reorder}>
      <table aria-label={label} className="flex w-full flex-col">
        <thead className="flex flex-col">{head}</thead>
        <tbody ref={rowsRef} className="flex flex-col">
          {children}
        </tbody>
      </table>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </ReorderContext>
  );
}

/** A table row can hold only cells, so one of them has to hold the row's DropMarker. */
function ReorderableRow({
  id,
  className,
  children,
}: Pick<ComponentPropsWithoutRef<"tr">, "className" | "children"> & {
  readonly id: string;
}): JSX.Element {
  const reorder = use(ReorderContext);
  return (
    <tr
      className={mergeClasses("relative data-[dragging=true]:opacity-50", className)}
      data-dragging={reorder?.drag?.id === id}
      data-reorder-item={id}
    >
      {children}
    </tr>
  );
}

export { ReorderableRow, ReorderableTable };
