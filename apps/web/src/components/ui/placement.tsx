"use client";

import {
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  createContext,
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button.tsx";
import { FIELD_CONTROL } from "@/components/ui/field-control-classes.ts";
import { Icon } from "@/components/ui/icon.tsx";
import { REORDER_COPY } from "@/ui/copy/reorder.ts";
import type { ReorderTile, TreeEdge } from "./placement-types.ts";

const DRAG_THRESHOLD = 4;
const OUTER_DROP_FRACTION = 0.25;
const MIDPOINT = 0.5;
const NO_TILES: readonly ReorderTile[] = [];

interface Point {
  readonly x: number;
  readonly y: number;
}

type TileEdge = "above" | "below" | "left" | "right";

const TILE_EDGES: readonly {
  readonly edge: TileEdge;
  readonly icon: ComponentPropsWithoutRef<typeof Icon>["name"];
}[] = [
  { edge: "above", icon: "chevron-up" },
  { edge: "left", icon: "chevron-left" },
  { edge: "right", icon: "chevron-right" },
  { edge: "below", icon: "chevron-down" },
];

interface Drop {
  readonly target: string | undefined;
  readonly tile?: TileEdge;
  readonly tree?: TreeEdge;
}

type Direction = "up" | "down";

interface Drag {
  readonly id: string;
  readonly destination?: Drop | undefined;
}

interface Reorder {
  readonly drag: Drag | undefined;
  readonly selected: string | undefined;
  readonly tiles: readonly ReorderTile[];
  readonly select?: ((id: string) => void) | undefined;
  readonly placeTile: (target: string, edge: TileEdge) => void;
  readonly closePlacement: () => void;
  readonly start: (id: string) => void;
  readonly move: (point: Point) => void;
  readonly drop: (point: Point) => void;
  readonly cancel: () => void;
  readonly keyboard: (id: string, direction: Direction) => void;
}

const ReorderContext = createContext<Reorder | undefined>(undefined);
ReorderContext.displayName = "Reorder";

function tileAt(
  list: HTMLUListElement,
  dragged: string,
  x: number,
  y: number,
): Drop | undefined {
  // Distance to the tile itself is zero inside it and grows beyond its
  // edges. This extends the drop zones into gaps and past the grid.
  let closest: { readonly target: string; readonly box: DOMRect } | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const item of list.children) {
    const target = item.getAttribute("data-reorder-item");
    if (target !== null) {
      const box = item.getBoundingClientRect();
      const distance = Math.hypot(
        Math.max(box.left - x, x - box.right, 0),
        Math.max(box.top - y, y - box.bottom, 0),
      );
      if (target === dragged && distance === 0) {
        return undefined;
      }
      if (target !== dragged && distance < nearestDistance) {
        closest = { target, box };
        nearestDistance = distance;
      }
    }
  }
  if (closest === undefined) {
    return undefined;
  }
  const { target, box } = closest;
  const wide =
    getComputedStyle(list).getPropertyValue("--tile-columns").trim() === "2";
  let outer = MIDPOINT;
  if (wide) {
    outer = OUTER_DROP_FRACTION;
    if (y >= box.top && y <= box.bottom) {
      if (x < box.left) {
        return { target, tile: "left" };
      }
      if (x > box.right) {
        return { target, tile: "right" };
      }
    }
  }
  const depth = (y - box.top) / box.height;
  if (depth < outer) {
    return { target, tile: "above" };
  }
  if (depth >= 1 - outer) {
    return { target, tile: "below" };
  }
  if (x < box.left + box.width / 2) {
    return { target, tile: "left" };
  }
  return { target, tile: "right" };
}

function treeAt(list: HTMLUListElement, { x, y }: Point): Drop | undefined {
  const hit = document.elementFromPoint(x, y);
  if (hit === null || !list.contains(hit)) {
    return undefined;
  }
  const row = hit.closest<HTMLElement>("[data-reorder-item]");
  if (row === null || !list.contains(row)) {
    return { target: undefined, tree: "after" };
  }
  const { top, height } = row.getBoundingClientRect();
  const fraction = (y - top) / height;
  const { reorderItem: target, reorderBranch } = row.dataset;
  if (
    reorderBranch === "true" &&
    fraction >= OUTER_DROP_FRACTION &&
    fraction <= 1 - OUTER_DROP_FRACTION
  ) {
    return { target, tree: "inside" };
  }
  if (fraction < MIDPOINT) {
    return { target, tree: "before" };
  }
  return { target, tree: "after" };
}

function rowAt(list: HTMLUListElement, { x, y }: Point): Drop | undefined {
  const bounds = list.getBoundingClientRect();
  if (x < bounds.left || x > bounds.right) {
    return undefined;
  }
  const row = Array.from(list.children).find((item) => {
    const box = item.getBoundingClientRect();
    return y < box.top + box.height / 2;
  });
  return { target: row?.getAttribute("data-reorder-item") ?? undefined };
}

// Only items displayed in a flat list participate in keyboard ordering.
function itemIds(list: HTMLUListElement | null): string[] {
  return Array.from(list?.children ?? [], (row) =>
    row.getAttribute("data-reorder-item"),
  ).filter((id) => id !== null);
}

function keepsRowOrder(
  list: HTMLUListElement | null,
  id: string,
  target: string | undefined,
): boolean {
  const ids = itemIds(list);
  const from = ids.indexOf(id);
  return from >= 0 && target === ids[from + 1];
}

function ReorderableList({
  children,
  label,
  className,
  layout = "rows",
  tiles = NO_TILES,
  onMove,
  tree,
}: {
  readonly children: ReactNode;
  readonly label: string;
  readonly className: string;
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
      target: string | undefined,
      edge: TreeEdge,
    ) => void;
    readonly step: (id: string, direction: Direction) => void;
    readonly busy: boolean;
    readonly restoreFocus: () => string | undefined;
  };
}): JSX.Element {
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | undefined>(undefined);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  // Pointer-up can arrive before React renders the destination.
  const activeRef = useRef<Drag | undefined>(undefined);
  const focusRef = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const id = tree?.restoreFocus() ?? focusRef.current;
    if (id === undefined) {
      return;
    }
    const row = Array.from(listRef.current?.children ?? []).find(
      (item) => item.getAttribute("data-reorder-item") === id,
    );
    const handle = row?.querySelector<HTMLButtonElement>(
      "[data-reorder-handle]:enabled",
    );
    handle?.focus();
    if (handle !== null && handle !== undefined) {
      focusRef.current = undefined;
    }
  });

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
  function place(id: string, destination: Drop): void {
    if (destination.tree !== undefined) {
      tree?.place(id, destination.target, destination.tree);
    } else if (onMove !== undefined && id !== destination.target) {
      setAnnouncement("");
      setSelected(undefined);
      focusRef.current = id;
      onMove(id, destination.target, destination.tile)
        .then((saved) => {
          let message = REORDER_COPY.failed;
          if (saved) {
            message = REORDER_COPY.reordered;
          }
          setAnnouncement(message);
        })
        .catch(() => {
          setAnnouncement(REORDER_COPY.failed);
        });
    }
  }
  function move(point: Point): void {
    if (listRef.current === null || activeRef.current === undefined) {
      return;
    }
    const list = listRef.current;
    const { id } = activeRef.current;
    let destination: Drop | undefined;
    if (tree !== undefined) {
      destination = treeAt(list, point);
    } else if (layout === "tiles") {
      destination = tileAt(list, id, point.x, point.y);
    } else {
      destination = rowAt(list, point);
    }
    show({ id, destination });
  }
  function drop(point: Point): void {
    const { current } = activeRef;
    if (current !== undefined) {
      let { destination } = current;
      if (layout === "tiles" && listRef.current !== null) {
        destination = tileAt(listRef.current, current.id, point.x, point.y);
      }
      if (
        destination !== undefined &&
        (tree !== undefined ||
          layout === "tiles" ||
          !keepsRowOrder(listRef.current, current.id, destination.target))
      ) {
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
    } else if (direction === "down" && index >= 0 && index < ids.length - 1) {
      place(id, { target: ids[index + 2] });
    }
  }
  function selectTile(id: string): void {
    if (tiles.length > 1) {
      setSelected((previous) => {
        if (previous === id) {
          return;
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
  const preview = drag?.destination;
  const dropAtEnd = preview !== undefined && preview.target === undefined;
  return (
    <ReorderContext value={context}>
      <ul
        ref={listRef}
        aria-label={label}
        className={`relative data-[drop-end=true]:after:absolute data-[drop-end=true]:after:inset-x-0 data-[drop-end=true]:after:bottom-0 data-[drop-end=true]:after:border-primary data-[drop-end=true]:after:border-t-2 ${className}`}
        data-layout={layout}
        data-root-drop={dropAtEnd && tree !== undefined}
        data-drop-end={dropAtEnd && tree === undefined}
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

// One item of a ReorderableList, as an li element with these attributes,
// which shows where a dragged item would go.
function ReorderableItem({
  id,
  children,
  className = "",
  ...attributes
}: Omit<ComponentPropsWithoutRef<"li">, "id"> & {
  readonly id: string;
  readonly children: ReactNode;
}): JSX.Element {
  const reorder = use(ReorderContext);
  const dragging = reorder?.drag?.id === id;
  let destination: Drop | undefined;
  if (!dragging && reorder?.drag?.destination?.target === id) {
    ({ destination } = reorder.drag);
  }
  return (
    <li
      {...attributes}
      className={`relative data-[dragging=true]:opacity-50 data-[drop-before=true]:before:absolute data-[drop-before=true]:before:inset-x-0 data-[drop-before=true]:before:border-primary data-[drop-before=true]:before:border-t-2 ${className}`}
      data-reorder-item={id}
      data-dragging={dragging}
      data-drop={destination?.tree}
      data-drop-edge={destination?.tile}
      data-tile-selected={reorder?.selected === id}
      data-drop-before={
        destination !== undefined &&
        destination.tree === undefined &&
        destination.tile === undefined
      }
    >
      {children}
    </li>
  );
}

function TilePlacement({ id }: { readonly id: string }): JSX.Element | null {
  const reorder = use(ReorderContext);
  if (reorder?.selected !== id) {
    return null;
  }
  return <TilePlacementControls id={id} reorder={reorder} />;
}

function TilePlacementControls({
  id,
  reorder,
}: {
  readonly id: string;
  readonly reorder: Reorder;
}): JSX.Element | null {
  const [targetId, setTargetId] = useState<string | undefined>();
  const source = reorder.tiles.find((tile) => tile.id === id);
  const targets = reorder.tiles.filter((tile) => tile.id !== id);
  const target = targets.find((tile) => tile.id === targetId) ?? targets[0];
  const select = useCallback((event: ChangeEvent<HTMLSelectElement>): void => {
    setTargetId(event.currentTarget.value);
  }, []);
  const keyDown = useCallback(
    (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        reorder.closePlacement();
      }
    },
    [reorder],
  );
  if (source === undefined || target === undefined) {
    return null;
  }
  return (
    <fieldset className="flex min-w-0 flex-wrap items-center gap-y-1 rounded-control border border-primary bg-field px-2">
      <legend className="sr-only">{REORDER_COPY.reorder(source.label)}</legend>
      <label className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm">
        <span className="shrink-0">{REORDER_COPY.relativeTo}</span>
        <select
          className={`${FIELD_CONTROL} min-h-(--target-size) min-w-0 truncate`}
          value={target.id}
          onChange={select}
          onKeyDown={keyDown}
        >
          {targets.map((tile) => (
            <option key={tile.id} value={tile.id}>
              {tile.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap">
        {TILE_EDGES.map(({ edge, icon }) => (
          <TilePlacementButton
            key={edge}
            target={target}
            edge={edge}
            icon={icon}
            place={reorder.placeTile}
            onKeyDown={keyDown}
          />
        ))}
      </div>
    </fieldset>
  );
}

function TilePlacementButton({
  target,
  edge,
  icon,
  place,
  onKeyDown,
}: {
  readonly target: ReorderTile;
  readonly edge: TileEdge;
  readonly icon: (typeof TILE_EDGES)[number]["icon"];
  readonly place: Reorder["placeTile"];
  readonly onKeyDown: (event: KeyboardEvent) => void;
}): JSX.Element {
  const choose = useCallback(
    (): void => place(target.id, edge),
    [edge, place, target.id],
  );
  const name = REORDER_COPY.place(edge, target.label);
  return (
    <Button
      variant="quiet"
      title={name}
      aria-label={name}
      onClick={choose}
      onKeyDown={onKeyDown}
    >
      <Icon name={icon} />
    </Button>
  );
}

// The handle that moves the item id of the ReorderableList it is in, named
// for the item's text; nothing while the list takes no moves.
function ReorderHandle({
  id,
  text,
  disabled = false,
}: {
  readonly id: string;
  readonly text: string;
  readonly disabled?: boolean;
}): JSX.Element | null {
  const reorder = use(ReorderContext);
  const pointerOriginRef = useRef<Point | undefined>(undefined);
  const draggedRef = useRef(false);

  const select = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      if (event.detail === 0 || !draggedRef.current) {
        reorder?.select?.(id);
      }
    },
    [id, reorder],
  );
  const pointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (event.button !== 0 || !event.isPrimary) {
        return;
      }
      event.preventDefault();
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
      draggedRef.current = false;
      if (reorder?.select === undefined) {
        reorder?.start(id);
      } else {
        pointerOriginRef.current = { x: event.clientX, y: event.clientY };
      }
    },
    [id, reorder],
  );
  const pointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
        return;
      }
      const origin = pointerOriginRef.current;
      if (origin !== undefined && !draggedRef.current) {
        if (
          Math.hypot(event.clientX - origin.x, event.clientY - origin.y) <
          DRAG_THRESHOLD
        ) {
          return;
        }
        draggedRef.current = true;
        reorder?.start(id);
      }
      reorder?.move({ x: event.clientX, y: event.clientY });
    },
    [id, reorder],
  );
  const pointerUp = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
        reorder?.drop({ x: event.clientX, y: event.clientY });
        pointerOriginRef.current = undefined;
      }
    },
    [reorder],
  );
  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        let direction: Direction = "up";
        if (event.key === "ArrowDown") {
          direction = "down";
        }
        reorder?.keyboard(id, direction);
      } else if (event.key === "Escape") {
        reorder?.cancel();
        reorder?.closePlacement();
      }
    },
    [id, reorder],
  );
  if (reorder === undefined) {
    return null;
  }
  let hint: string = REORDER_COPY.dragHint;
  let pressed: boolean | undefined;
  if (reorder.select !== undefined) {
    hint = REORDER_COPY.tileHint;
    pressed = reorder.selected === id;
  }
  return (
    <Button
      variant="icon"
      className="in-[.pinned-head]:w-8 in-data-outline-node:w-(--target-size) in-[.pinned-head]:min-w-8 cursor-grab touch-none in-[.pinned-head]:px-0 in-data-outline-node:px-0 active:cursor-grabbing"
      data-reorder-handle={true}
      aria-label={REORDER_COPY.reorder(text)}
      title={hint}
      aria-pressed={pressed}
      onClick={select}
      disabled={disabled}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={reorder.cancel}
      onLostPointerCapture={reorder.cancel}
      onKeyDown={keyDown}
    >
      <Icon name="grip" />
    </Button>
  );
}

export { ReorderableItem, ReorderableList, ReorderHandle, TilePlacement };
