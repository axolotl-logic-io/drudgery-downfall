"use client";

import {
  type ComponentPropsWithoutRef,
  type JSX,
  type ReactNode,
  use,
} from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import {
  MAX_ROW_INDENT_DEPTH,
  type TileEdge,
} from "@/components/base/placement-target.ts";
import { ReorderContext } from "@/components/base/reorder-context.ts";

const ROW_INDENTS = [
  "row-indent-0",
  "row-indent-1",
  "row-indent-2",
  "row-indent-3",
  "row-indent-4",
  "row-indent-5",
];

// One item of a ReorderableList, as an li element with these attributes,
// which shows where a dragged item would go.
function ReorderableItem({
  id,
  children,
  className = "",
  depth = 0,
  parentId,
  container,
  ...attributes
}: Omit<ComponentPropsWithoutRef<"li">, "id"> & {
  readonly id: string;
  readonly children: ReactNode;
  readonly depth?: number;
  readonly parentId?: string | null;
  readonly container?: boolean;
}): JSX.Element {
  const reorder = use(ReorderContext);
  const isDragging = reorder?.drag?.id === id;
  const destination = reorder?.drag?.destination;
  const row = destination?.row;
  let tile: TileEdge | undefined;
  if (destination?.target === id) {
    ({ tile } = destination);
  }
  const indent = Math.min(depth, MAX_ROW_INDENT_DEPTH);
  return (
    <li
      {...attributes}
      className={mergeClasses(
        "relative data-[dragging=true]:opacity-50",
        ROW_INDENTS[indent],
        indent > 0 && "ms-(--reorder-offset)",
        className,
      )}
      data-reorder-item={id}
      data-reorder-depth={depth}
      data-reorder-parent={parentId}
      data-reorder-container={container}
      data-dragging={isDragging}
      data-drop-edge={tile}
      data-tile-selected={reorder?.selected === id}
    >
      {children}
      {row?.marker === id && (
        <span
          aria-hidden="true"
          data-placement={row.edge}
          className={mergeClasses(
            "pointer-events-none absolute -start-(--reorder-offset) end-0 z-(--z-sticky-control) rounded-control border-t-2 border-primary data-[placement=after]:bottom-0 data-[placement=before]:top-0 data-[placement=inside]:inset-y-0 data-[placement=inside]:border-2",
            ROW_INDENTS[row.indent],
          )}
        />
      )}
    </li>
  );
}

export { ReorderableItem };
