"use client";

import { type ComponentPropsWithoutRef, type JSX, type ReactNode, use } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { MAX_ROW_INDENT_DEPTH, ROW_INDENTS, type TileEdge } from "@/web/base/placement-target.ts";
import { ReorderContext } from "@/web/base/reorder-context.ts";

/** Shows where a dragged row will go, along the edge of the nearest positioned row. */
function DropMarker({ id }: { readonly id: string }): JSX.Element | undefined {
  const row = use(ReorderContext)?.drag?.destination?.row;
  if (row?.marker !== id) {
    return undefined;
  }
  return (
    <span
      aria-hidden="true"
      data-placement={row.edge}
      className={mergeClasses(
        "pointer-events-none absolute -start-(--reorder-offset) end-0 z-(--z-sticky-control) rounded-control border-t-2 border-primary data-[placement=after]:bottom-0 data-[placement=before]:top-0 data-[placement=inside]:inset-y-0 data-[placement=inside]:border-2",
        ROW_INDENTS[row.indent],
      )}
    />
  );
}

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
      <DropMarker id={id} />
    </li>
  );
}

export { DropMarker, ReorderableItem };
