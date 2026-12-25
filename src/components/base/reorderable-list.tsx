"use client";

import {
  type JSX,
  type ReactNode,
  type RefObject,
  useRef,
  useState,
} from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import {
  type Drop,
  type Point,
  rowAt,
  type TileEdge,
  tileAt,
} from "@/components/base/placement-target.ts";
import {
  type Direction,
  type Drag,
  type Reorder,
  ReorderContext,
  type ReorderTile,
} from "@/components/base/reorder-context.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import { useReorderFocus } from "@/hooks/shared/use-reorder-focus.ts";
import {
  type Crossing,
  type ReorderZone,
  useReorderGroup,
} from "@/hooks/shared/use-reorder-group.ts";

const NO_TILES: readonly ReorderTile[] = [];

// Only items displayed in a flat list participate in keyboard ordering.
function itemIds(list: HTMLUListElement | null): string[] {
  return Array.from(list?.children ?? [], (row) =>
    row.getAttribute("data-reorder-item"),
  ).filter((id) => id !== null);
}

function ReorderableList({
  ref,
  children,
  label,
  className,
  layout = "rows",
  tiles = NO_TILES,
  onMove,
  zone,
  tree,
}: {
  // For a caller that moves focus to a row's handle itself.
  readonly ref?: RefObject<HTMLUListElement | null>;
  readonly children: ReactNode;
  readonly label: string;
  readonly className: string;
  // Joins the ReorderGroup around the list, if any, so its rows can be
  // dragged to the group's other lists, and theirs to it.
  readonly zone?: ReorderZone | undefined;
  readonly layout?: "rows" | "cards" | "tiles";
  readonly tiles?: readonly ReorderTile[];
  readonly onMove?:
    | ((
        id: string,
        target: string | undefined,
        edge?: TileEdge,
      ) => Promise<boolean>)
    | undefined;
  readonly tree?: {
    readonly place: (
      id: string,
      parentId: string | null,
      before: string | undefined,
    ) => void;
    readonly step: (id: string, direction: Direction) => void;
    readonly busy: boolean;
  };
}): JSX.Element {
  const ownRef = useRef<HTMLUListElement>(null);
  const listRef = ref ?? ownRef;
  const [drag, setDrag] = useState<Drag | undefined>(undefined);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  // Pointer-up can arrive before React renders the destination.
  const activeRef = useRef<Drag | undefined>(undefined);
  const focusRef = useReorderFocus(listRef, zone);
  const group = useReorderGroup();
  const zoneKey = zone?.key;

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
    group?.end();
  }
  function report(saving: Promise<boolean>, saved: string): void {
    saving
      .then((ok) => {
        const message = ok ? saved : REORDER_COPY.failed;
        setAnnouncement(message);
      })
      .catch(() => {
        setAnnouncement(REORDER_COPY.failed);
      });
  }
  function transfer(id: string, to: string, before: string | undefined): void {
    if (zone === undefined) {
      return;
    }
    setAnnouncement("");
    group?.arrive(to, id);
    report(
      zone.transfer(id, to, before).then((saved) => {
        if (!saved) {
          group?.arrive(to, undefined);
        }
        return saved;
      }),
      REORDER_COPY.moved,
    );
  }
  function place(id: string, destination: Drop): void {
    if (tree !== undefined && destination.row !== undefined) {
      tree.place(id, destination.row.parentId, destination.target);
    } else if (onMove !== undefined && id !== destination.target) {
      setAnnouncement("");
      setSelected(undefined);
      focusRef.current = id;
      report(
        onMove(id, destination.target, destination.tile),
        REORDER_COPY.reordered,
      );
    }
  }
  // Where a row of this list dragged to point would land in another list of
  // its group, which that list shows; nothing over this list or none.
  function crossing(id: string, point: Point): Crossing | undefined {
    if (zoneKey === undefined || layout === "tiles") {
      return undefined;
    }
    return group?.cross(zoneKey, id, point);
  }
  function move(point: Point): void {
    if (listRef.current === null || activeRef.current === undefined) {
      return;
    }
    const list = listRef.current;
    const { id } = activeRef.current;
    let destination: Drop | undefined;
    if (layout === "tiles") {
      destination = tileAt(list, id, point.x, point.y);
    } else if (crossing(id, point) === undefined) {
      destination = rowAt(list, id, point);
    }
    show({ id, destination });
  }
  function drop(point: Point): void {
    const { current } = activeRef;
    const across: Crossing | undefined =
      current === undefined ? undefined : crossing(current.id, point);
    if (current !== undefined && across !== undefined) {
      transfer(current.id, across.zone, across.drop.target);
    } else if (current !== undefined) {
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

  // A row of another list in the group, dragged over this one.
  const shown =
    zoneKey !== undefined && group?.over?.zone === zoneKey
      ? { id: group.over.dragged, destination: group.over.drop }
      : drag;
  let context: Reorder | undefined;
  if (onMove !== undefined || tree !== undefined) {
    context = {
      drag: shown,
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
      <ul
        ref={listRef}
        aria-label={label}
        className={mergeClasses("relative", className)}
      >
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
