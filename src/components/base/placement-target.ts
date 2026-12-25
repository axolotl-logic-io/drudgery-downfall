const OUTER_DROP_FRACTION = 0.25;
const MIDPOINT = 0.5;

// The class for each depth. Rows deeper than the last one share its indent.
const ROW_INDENTS = [
  "row-indent-0",
  "row-indent-1",
  "row-indent-2",
  "row-indent-3",
  "row-indent-4",
  "row-indent-5",
];
const MAX_ROW_INDENT_DEPTH: number = ROW_INDENTS.length - 1;

interface Point {
  readonly x: number;
  readonly y: number;
}

type RowEdge = "before" | "after" | "inside";
type TileEdge = "above" | "below" | "left" | "right";

interface Drop {
  readonly target: string | undefined;
  readonly tile?: TileEdge;
  readonly row?: {
    readonly edge: RowEdge;
    readonly marker: string;
    readonly parentId: string | null;
    readonly indent: number;
  };
}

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
    if (target === null) {
      continue;
    }
    const box = item.getBoundingClientRect();
    const distance = Math.hypot(
      Math.max(box.left - x, x - box.right, 0),
      Math.max(box.top - y, y - box.bottom, 0),
    );
    if (target === dragged && distance === 0) {
      return undefined;
    }
    if (target === dragged || distance >= nearestDistance) {
      continue;
    }
    closest = { target, box };
    nearestDistance = distance;
  }
  if (closest === undefined) {
    return undefined;
  }
  const { target, box } = closest;
  const hasTwoColumns =
    getComputedStyle(list).getPropertyValue("--tile-columns").trim() === "2";
  let outer = MIDPOINT;
  if (hasTwoColumns) {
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

function rowAt(
  list: HTMLUListElement,
  dragged: string,
  { x, y }: Point,
): Drop | undefined {
  const bounds = list.getBoundingClientRect();
  if (x < bounds.left || x > bounds.right) {
    return undefined;
  }
  const rows = Array.from(list.children).flatMap((item) => {
    if (!(item instanceof HTMLElement)) {
      return [];
    }
    const {
      reorderItem: id,
      reorderContainer,
      reorderDepth,
      reorderParent,
    } = item.dataset;
    if (id === undefined) {
      return [];
    }
    return [
      {
        id,
        box: item.getBoundingClientRect(),
        depth: Number(reorderDepth ?? 0),
        parentId: reorderParent ?? null,
        container: reorderContainer === "true",
      },
    ];
  });
  let index = rows.findIndex(({ box }) => y < box.top + box.height * MIDPOINT);
  if (index === -1) {
    index = rows.length;
  }
  const previous = rows[index - 1];
  let edge: RowEdge = "before";
  if (
    previous !== undefined &&
    (index === rows.length || y <= previous.box.bottom)
  ) {
    index -= 1;
    edge = "after";
    if (y > previous.box.bottom) {
      index = rows.findLastIndex(({ depth }) => depth === 0);
    }
  }
  const target = rows[index];
  if (target === undefined || target.id === dragged) {
    return undefined;
  }
  const fraction = (y - target.box.top) / target.box.height;
  if (
    target.container &&
    fraction >= OUTER_DROP_FRACTION &&
    fraction <= 1 - OUTER_DROP_FRACTION
  ) {
    edge = "inside";
  }
  // The visible rows of a branch are contiguous in display order.
  function afterBranch(start: number, depth: number): number {
    let end = start + 1;
    while ((rows[end]?.depth ?? 0) > depth) {
      end += 1;
    }
    return end;
  }

  function siblingIdAt(
    position: number,
    parent: string | null,
  ): string | undefined {
    const row = rows[position];
    if (row?.parentId === parent) {
      return row.id;
    }
    return undefined;
  }

  // A row dragged in from another list has no branch or place here to keep.
  const source = rows.findIndex(({ id }) => id === dragged);
  const sourceRow = rows[source];
  let sourceEnd = -1;
  if (sourceRow !== undefined) {
    sourceEnd = afterBranch(source, sourceRow.depth);
    if (index > source && index < sourceEnd) {
      return undefined;
    }
  }
  let marker = target;
  let { parentId } = target;
  let before: string | undefined = target.id;
  if (edge === "after") {
    const end = afterBranch(index, target.depth);
    marker = rows[end - 1] ?? target;
    before = siblingIdAt(end, parentId);
  } else if (edge === "inside") {
    parentId = target.id;
    before = undefined;
  }
  if (
    sourceRow !== undefined &&
    parentId === sourceRow.parentId &&
    before === siblingIdAt(sourceEnd, parentId)
  ) {
    return undefined;
  }
  return {
    target: before,
    row: {
      edge,
      marker: marker.id,
      parentId,
      indent:
        Math.min(marker.depth, MAX_ROW_INDENT_DEPTH) -
        Math.min(target.depth, MAX_ROW_INDENT_DEPTH),
    },
  };
}

export type { Drop, Point, TileEdge };
export { MAX_ROW_INDENT_DEPTH, ROW_INDENTS, rowAt, tileAt };
