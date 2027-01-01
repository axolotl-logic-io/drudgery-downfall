"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type RefObject, useRef, useState } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import {
  type Drop,
  type Point,
  rowAt,
  type TileEdge,
  tileAt,
} from "@/web/base/placement-target.ts";
import {
  type Direction,
  type Drag,
  type Reorder,
  ReorderContext,
  type ReorderTile,
} from "@/web/base/reorder-context.ts";
import { useReorderFocus } from "@/web/base/use-reorder-focus.ts";

const NO_TILES: readonly ReorderTile[] = [];

function itemIds(list: HTMLUListElement | null): string[] {
  return Array.from(list?.children ?? [], (row) => row.getAttribute("data-reorder-item")).filter(
    (id) => id !== null,
  );
}

function ReorderableList({
  ref,
  children,
  label,
  className,
  layout = "rows",
  tiles = NO_TILES,
  onMove,
  tree,
}: {
  readonly ref?: RefObject<HTMLUListElement | null>;
  readonly children: ReactNode;
  readonly label: string;
  readonly className: string;
  readonly layout?: "rows" | "cards" | "tiles";
  readonly tiles?: readonly ReorderTile[];
  readonly onMove?:
    | ((id: string, target: string | undefined, edge?: TileEdge) => Promise<boolean>)
    | undefined;
  readonly tree?: {
    readonly place: (id: string, parentId: string | null, before: string | undefined) => void;
    readonly step: (id: string, direction: Direction) => void;
    readonly busy: boolean;
  };
}): JSX.Element {
  const t = useTranslations();
  const ownRef = useRef<HTMLUListElement>(null);
  const listRef = ref ?? ownRef;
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

  let context: Reorder | undefined;
  if (onMove !== undefined || tree !== undefined) {
    context = {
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
      context = { ...context, select: selectTile };
    }
  }
  return (
    <ReorderContext value={context}>
      <ul ref={listRef} aria-label={label} className={mergeClasses("relative", className)}>
        {children}
      </ul>
      {onMove !== undefined && (
        <span className="sr-only" aria-live="polite">
          {announcement}
        </span>
      )}
    </ReorderContext>
  );
}

export { ReorderableList };
