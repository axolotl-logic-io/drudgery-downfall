"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useRef, useState } from "react";
import {
  type Drop,
  type Point,
  rowAt,
  type TileEdge,
  tileAt,
} from "@/web/base/placement-target.ts";
import type { Direction, Drag, Reorder, ReorderTile } from "@/web/base/reorder-context.ts";
import { useReorderFocus } from "@/web/base/use-reorder-focus.ts";

const NO_TILES: readonly ReorderTile[] = [];

function itemIds(list: HTMLElement | null): string[] {
  return Array.from(list?.children ?? [], (row) => row.getAttribute("data-reorder-item")).filter(
    (id) => id !== null,
  );
}

interface ReorderOptions {
  readonly layout?: "rows" | "tiles" | undefined;
  readonly tiles?: readonly ReorderTile[] | undefined;
  readonly onMove?:
    | ((id: string, target: string | undefined, edge?: TileEdge) => Promise<boolean>)
    | undefined;
  readonly tree?:
    | {
        readonly place: (id: string, parentId: string | null, before: string | undefined) => void;
        readonly step: (id: string, direction: Direction) => void;
        readonly busy: boolean;
      }
    | undefined;
}

/** Moves the children of an element, by dragging their handles or with the arrow keys. */
function useReorder(
  listRef: RefObject<HTMLElement | null>,
  { layout = "rows", tiles = NO_TILES, onMove, tree }: ReorderOptions,
): {
  /** Undefined if nothing can move. */
  readonly reorder: Reorder | undefined;
  /** What a screen reader says about the last move. */
  readonly announcement: string;
} {
  const t = useTranslations();
  const [drag, setDrag] = useState<Drag | undefined>(undefined);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  const activeRef = useRef<Drag | undefined>(undefined);
  const focusRef = useReorderFocus(listRef);

  function show(next: Drag | undefined): void {
    activeRef.current = next;
    setDrag(next);
  }
  function start(id: string): void {
    if (tree?.busy !== true) {
      show({ id });
      setSelected(undefined);
    }
  }
  function cancel(): void {
    show(undefined);
  }
  function report(saving: Promise<boolean>, saved: string): void {
    saving
      .then((ok) => {
        const message = ok ? saved : t("reorder.failed");
        setAnnouncement(message);
      })
      .catch(() => {
        setAnnouncement(t("reorder.failed"));
      });
  }
  function place(id: string, destination: Drop): void {
    if (tree !== undefined && destination.row !== undefined) {
      tree.place(id, destination.row.parentId, destination.target);
    } else if (onMove !== undefined && id !== destination.target) {
      setAnnouncement("");
      setSelected(undefined);
      focusRef.current = id;
      report(onMove(id, destination.target, destination.tile), t("reorder.reordered"));
    }
  }
  function move(point: Point): void {
    if (listRef.current === null || activeRef.current === undefined) {
      return;
    }
    const list = listRef.current;
    const { id } = activeRef.current;
    const destination =
      layout === "tiles" ? tileAt(list, id, point.x, point.y) : rowAt(list, id, point);
    show({ id, destination });
  }
  function drop(point: Point): void {
    const { current } = activeRef;
    if (current !== undefined) {
      let { destination } = current;
      if (layout === "tiles" && listRef.current !== null) {
        destination = tileAt(listRef.current, current.id, point.x, point.y);
      }
      if (destination !== undefined) {
        place(current.id, destination);
      }
    }
    cancel();
  }
  function keyboard(id: string, direction: Direction): void {
    if (tree !== undefined) {
      tree.step(id, direction);
      return;
    }
    const ids = itemIds(listRef.current);
    const index = ids.indexOf(id);
    if (direction === "up" && index > 0) {
      place(id, { target: ids[index - 1] });
    } else if (direction === "down" && index !== -1 && index < ids.length - 1) {
      place(id, { target: ids[index + 2] });
    }
  }
  function selectTile(id: string): void {
    if (tiles.length > 1) {
      setSelected((previous): string | undefined => {
        if (previous === id) {
          return undefined;
        }
        return id;
      });
    }
  }
  function placeTile(target: string, tile: TileEdge): void {
    if (selected !== undefined) {
      place(selected, { target, tile });
    }
  }
  function closePlacement(): void {
    if (selected !== undefined) {
      focusRef.current = selected;
      setSelected(undefined);
    }
  }

  let reorder: Reorder | undefined;
  if (onMove !== undefined || tree !== undefined) {
    reorder = {
      drag,
      selected,
      tiles,
      start,
      move,
      drop,
      cancel,
      keyboard,
      placeTile,
      closePlacement,
    };
    if (layout === "tiles") {
      reorder = { ...reorder, select: selectTile };
    }
  }
  return { reorder, announcement };
}

export type { ReorderOptions };
export { useReorder };
