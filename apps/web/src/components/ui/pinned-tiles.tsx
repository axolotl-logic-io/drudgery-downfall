"use client";

import type { ComponentProps, JSX, ReactNode } from "react";
import {
  ReorderableItem,
  ReorderableList,
} from "@/components/ui/placement.tsx";
import type { PinEdge } from "@/lists/list-pin-layout.ts";

const PINNED_TILE =
  "group/pinned-tile flex min-w-0 flex-col @folio:data-[tile-paired=false]:col-span-full data-drop-edge:after:pointer-events-none data-drop-edge:after:absolute data-[drop-edge=above]:after:inset-x-0 data-[drop-edge=below]:after:inset-x-0 data-[drop-edge=left]:after:inset-y-0 data-[drop-edge=right]:after:inset-y-0 data-[drop-edge=above]:after:top-0 data-[drop-edge=right]:after:right-0 data-[drop-edge=below]:after:bottom-0 data-[drop-edge=left]:after:left-0 data-drop-edge:after:z-10 data-[drop-edge=above]:after:h-1 data-[drop-edge=below]:after:h-1 data-[drop-edge=left]:after:w-1 data-[drop-edge=right]:after:w-1 data-drop-edge:after:rounded-control data-drop-edge:after:bg-primary";

function PinnedTiles({
  label,
  onMove,
  children,
  className = "",
}: {
  readonly label: string;
  readonly onMove: (
    id: string,
    target: string | undefined,
    edge?: PinEdge,
  ) => Promise<boolean>;
  readonly children: ReactNode;
  readonly className?: string;
}): JSX.Element {
  return (
    <div className="@container">
      <ReorderableList
        label={label}
        layout="tiles"
        onMove={onMove}
        className={`@folio:tile-columns-two grid grid-cols-folio-tiles items-start gap-3 ${className}`}
      >
        {children}
      </ReorderableList>
    </div>
  );
}

function PinnedTile({
  paired,
  ...props
}: Omit<ComponentProps<typeof ReorderableItem>, "className"> & {
  readonly paired: boolean;
}): JSX.Element {
  return (
    <ReorderableItem
      {...props}
      className={PINNED_TILE}
      data-tile-paired={paired}
    />
  );
}

export { PinnedTile, PinnedTiles };
