"use client";

import type { JSX, ReactNode } from "react";
import {
  ReorderableItem,
  ReorderableList,
} from "@/client/shared/ui/placement.tsx";
import type { PinEdge } from "@/shared/domain/passages/passage-pin-layout.ts";
import { mergeClasses } from "@/shared/presentation/ui/merge-classes.ts";
import type { ReorderTile } from "@/shared/presentation/ui/placement-types.ts";

const PINNED_TILE =
  "group/pinned-tile flex min-w-0 flex-col @folio:data-[tile-paired=false]:col-span-full data-drop-edge:after:pointer-events-none data-drop-edge:after:absolute data-[drop-edge=above]:after:inset-x-0 data-[drop-edge=below]:after:inset-x-0 data-[drop-edge=left]:after:inset-y-0 data-[drop-edge=right]:after:inset-y-0 data-[drop-edge=above]:after:top-0 data-[drop-edge=right]:after:right-0 data-[drop-edge=below]:after:bottom-0 data-[drop-edge=left]:after:left-0 data-drop-edge:after:z-(--z-sticky-control) data-[drop-edge=above]:after:h-1 data-[drop-edge=below]:after:h-1 data-[drop-edge=left]:after:w-1 data-[drop-edge=right]:after:w-1 data-drop-edge:after:rounded-control data-drop-edge:after:bg-primary";

interface PinnedTile extends ReorderTile {
  readonly paired: boolean;
  readonly card: ReactNode;
}

function PinnedTiles({
  label,
  onMove,
  tiles,
  className = "",
}: {
  readonly label: string;
  readonly onMove: (
    id: string,
    target: string | undefined,
    edge?: PinEdge,
  ) => Promise<boolean>;
  readonly tiles: readonly PinnedTile[];
  readonly className?: string;
}): JSX.Element {
  return (
    <div className="@container">
      <ReorderableList
        label={label}
        layout="tiles"
        tiles={tiles}
        onMove={onMove}
        className={mergeClasses(
          "@folio:tile-columns-two grid grid-cols-folio-tiles items-start gap-3",
          className,
        )}
      >
        {tiles.map(({ id, paired, card }) => (
          <ReorderableItem
            key={id}
            id={id}
            className={PINNED_TILE}
            data-tile-paired={paired}
          >
            {card}
          </ReorderableItem>
        ))}
      </ReorderableList>
    </div>
  );
}

export { PinnedTiles };
