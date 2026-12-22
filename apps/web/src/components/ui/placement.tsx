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
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button.tsx";
import { NativeSelect } from "@/components/ui/field-control.tsx";
import type { Icon } from "@/components/ui/icon.tsx";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import type { ReorderTile } from "@/components/ui/placement-types.ts";
import { REORDER_COPY } from "@/copy/reorder.ts";
import {
  type Crossing,
  type ReorderZone,
  useReorderGroup,
} from "@/hooks/use-reorder-group.ts";
import {
  type Drop,
  MAX_ROW_INDENT_DEPTH,
  type Point,
  rowAt,
  type TileEdge,
  tileAt,
} from "./placement-target.ts";

const DRAG_THRESHOLD = 4;
const NO_TILES: readonly ReorderTile[] = [];
const ROW_INDENTS = [
  "row-indent-0",
  "row-indent-1",
  "row-indent-2",
  "row-indent-3",
  "row-indent-4",
  "row-indent-5",
];

const TILE_EDGES: readonly {
  readonly edge: TileEdge;
  readonly icon: ComponentPropsWithoutRef<typeof Icon>["name"];
}[] = [
  { edge: "above", icon: "chevron-up" },
  { edge: "left", icon: "chevron-left" },
  { edge: "right", icon: "chevron-right" },
  { edge: "below", icon: "chevron-down" },
];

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

// Only items displayed in a flat list participate in keyboard ordering.
function itemIds(list: HTMLUListElement | null): string[] {
  return Array.from(list?.children ?? [], (row) =>
    row.getAttribute("data-reorder-item"),
  ).filter((id) => id !== null);
}

function ReorderableList({
  children,
  label,
  className,
  layout = "rows",
  tiles = NO_TILES,
  onMove,
  zone,
  tree,
}: {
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
  const group = useReorderGroup();
  const zoneKey = zone?.key;
  const zoneArea = zone?.area;
  const join = group?.join;
  useEffect((): (() => void) | undefined => {
    if (join === undefined || zoneKey === undefined || zoneArea === undefined) {
      return undefined;
    }
    return join(zoneKey, {
      area: () => zoneArea.current,
      list: () => listRef.current,
    });
  }, [join, zoneKey, zoneArea]);
  useLayoutEffect(() => {
    function handleOf(item: string): HTMLButtonElement | undefined {
      const row = Array.from(listRef.current?.children ?? []).find(
        (each) => each.getAttribute("data-reorder-item") === item,
      );
      return (
        row?.querySelector<HTMLButtonElement>(
          "[data-reorder-handle]:enabled",
        ) ?? undefined
      );
    }
    const id = tree?.restoreFocus() ?? focusRef.current;
    if (id !== undefined) {
      const handle = handleOf(id);
      handle?.focus();
      if (handle !== undefined) {
        focusRef.current = undefined;
      }
      return;
    }
    // A row moved in from another list takes focus once it is here, unless
    // the user has moved focus on since it left.
    if (zoneKey === undefined) {
      return;
    }
    const arrival = group?.arriving(zoneKey);
    if (arrival === undefined) {
      return;
    }
    const handle = handleOf(arrival);
    if (handle !== undefined) {
      if (document.activeElement === document.body) {
        handle.focus();
      }
      group?.arrive(zoneKey, undefined);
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
    group?.end();
  }
  function report(saving: Promise<boolean>, saved: string): void {
    saving
      .then((ok) => {
        let message = REORDER_COPY.failed;
        if (ok) {
          message = saved;
        }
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
    let across: Crossing | undefined;
    if (current !== undefined) {
      across = crossing(current.id, point);
    }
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
  let shown = drag;
  if (zoneKey !== undefined && group?.over?.zone === zoneKey) {
    shown = { id: group.over.dragged, destination: group.over.drop };
  }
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
        data-layout={layout}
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
  const selectId = useId();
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
      <label
        className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm"
        htmlFor={selectId}
      >
        <span className="shrink-0">{REORDER_COPY.relativeTo}</span>
        <NativeSelect
          id={selectId}
          className="min-h-target min-w-0"
          value={target.id}
          onChange={select}
          onKeyDown={keyDown}
          options={targets.map((tile) => ({
            value: tile.id,
            label: tile.label,
          }))}
        />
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
  const choose = useCallback((): void => {
    place(target.id, edge);
  }, [edge, place, target.id]);
  const name = REORDER_COPY.place(edge, target.label);
  return (
    <Button
      variant="icon"
      icon={icon}
      label={name}
      onClick={choose}
      onKeyDown={onKeyDown}
    />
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
  let isSelected: boolean | undefined;
  if (reorder.select !== undefined) {
    hint = REORDER_COPY.tileHint;
    isSelected = reorder.selected === id;
  }
  return (
    <Button
      variant="icon"
      size="sm"
      className="cursor-grab touch-none active:cursor-grabbing"
      data-reorder-handle={true}
      label={REORDER_COPY.reorder(text)}
      title={hint}
      pressed={isSelected}
      onClick={select}
      disabled={disabled}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={reorder.cancel}
      onLostPointerCapture={reorder.cancel}
      onKeyDown={keyDown}
      icon="grip"
    />
  );
}

export { ReorderableItem, ReorderableList, ReorderHandle, TilePlacement };
