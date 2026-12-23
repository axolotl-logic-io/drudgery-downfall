"use client";

import {
  createContext,
  type RefObject,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type Drop,
  type Point,
  rowAt,
} from "@/components/base/placement-target.ts";

// A list's place in its ReorderGroup (reorder-group.tsx): key names the
// list, area is the element a drag over it targets, such as its card, and
// transfer moves the row id to the list to, just before the row before, or
// to its end.
interface ReorderZone {
  readonly key: string;
  readonly area: RefObject<HTMLElement | null>;
  readonly transfer: (
    id: string,
    to: string,
    before: string | undefined,
  ) => Promise<boolean>;
}

interface Zone {
  readonly area: () => HTMLElement | null;
  readonly list: () => HTMLUListElement | null;
}

// Where the row dragged, out of its own list, would land: in zone, at drop.
interface Crossing {
  readonly zone: string;
  readonly dragged: string;
  readonly drop: Drop;
}

interface ReorderGroupState {
  // The crossing every list of the group shows.
  readonly over: Crossing | undefined;
  readonly join: (key: string, zone: Zone) => () => void;
  // Where the row dragged out of from would land at point, which the
  // group then shows: undefined over from itself or no list.
  readonly cross: (
    from: string,
    dragged: string,
    point: Point,
  ) => Crossing | undefined;
  readonly end: () => void;
  // The row moving into zone, which takes focus once it arrives there.
  readonly arrive: (zone: string, id: string | undefined) => void;
  readonly arriving: (zone: string) => string | undefined;
}

const ReorderGroupContext = createContext<ReorderGroupState | undefined>(
  undefined,
);
ReorderGroupContext.displayName = "ReorderGroup";

function isInside(box: DOMRect, { x, y }: Point): boolean {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

function isSameCrossing(
  a: Crossing | undefined,
  b: Crossing | undefined,
): boolean {
  return (
    a?.zone === b?.zone &&
    a?.dragged === b?.dragged &&
    a?.drop.target === b?.drop.target &&
    a?.drop.row?.marker === b?.drop.row?.marker &&
    a?.drop.row?.edge === b?.drop.row?.edge
  );
}

function crossingAt(
  zones: ReadonlyMap<string, Zone>,
  from: string,
  dragged: string,
  point: Point,
): Crossing | undefined {
  for (const [key, zone] of zones) {
    const area = zone.area();
    if (area !== null && isInside(area.getBoundingClientRect(), point)) {
      if (key === from) {
        return undefined;
      }
      // The row's place follows the pointer's height anywhere in the area,
      // and is the end of a list without rows.
      const list = zone.list();
      let drop: Drop | undefined;
      if (list !== null) {
        const box = list.getBoundingClientRect();
        drop = rowAt(list, dragged, {
          x: Math.min(Math.max(point.x, box.left), box.right),
          y: point.y,
        });
      }
      return { zone: key, dragged, drop: drop ?? { target: undefined } };
    }
  }
  return undefined;
}

function useReorderGroupState(): ReorderGroupState {
  const zonesRef = useRef(new Map<string, Zone>());
  const arrivalRef = useRef<
    { readonly zone: string; readonly id: string } | undefined
  >(undefined);
  const [over, setOver] = useState<Crossing | undefined>(undefined);
  const join = useCallback((key: string, zone: Zone): (() => void) => {
    zonesRef.current.set(key, zone);
    return (): void => {
      if (zonesRef.current.get(key) === zone) {
        zonesRef.current.delete(key);
      }
    };
  }, []);
  const cross = useCallback(
    (from: string, dragged: string, point: Point): Crossing | undefined => {
      const found = crossingAt(zonesRef.current, from, dragged, point);
      setOver((previous) => {
        if (isSameCrossing(previous, found)) {
          return previous;
        }
        return found;
      });
      return found;
    },
    [],
  );
  const end = useCallback((): void => {
    setOver(undefined);
  }, []);
  const arrive = useCallback((zone: string, id: string | undefined): void => {
    if (id === undefined) {
      arrivalRef.current = undefined;
    } else {
      arrivalRef.current = { zone, id };
    }
  }, []);
  const arriving = useCallback((zone: string): string | undefined => {
    const arrival = arrivalRef.current;
    if (arrival?.zone === zone) {
      return arrival.id;
    }
    return undefined;
  }, []);
  return useMemo(
    (): ReorderGroupState => ({ over, join, cross, end, arrive, arriving }),
    [over, join, cross, end, arrive, arriving],
  );
}

function useReorderGroup(): ReorderGroupState | undefined {
  return use(ReorderGroupContext);
}

// Whether a row from another list of the group is dragged over zone.
function useHasCrossingInto(zone: string): boolean {
  return use(ReorderGroupContext)?.over?.zone === zone;
}

export type { Crossing, ReorderZone };
export {
  ReorderGroupContext,
  useHasCrossingInto,
  useReorderGroup,
  useReorderGroupState,
};
