"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import {
  type ReorderZone,
  useReorderGroup,
} from "@/hooks/shared/use-reorder-group.ts";

// The handle that reorders a row, unless it is disabled or not in the list.
function reorderHandle(
  list: HTMLUListElement | null,
  item: string,
): HTMLButtonElement | undefined {
  const row = Array.from(list?.children ?? []).find(
    (each) => each.getAttribute("data-reorder-item") === item,
  );
  return (
    row?.querySelector<HTMLButtonElement>("[data-reorder-handle]:enabled") ??
    undefined
  );
}

// Joins the list to the ReorderGroup around it as zone, if it has one, and
// gives a moved row's handle focus once the row is in its new place. The
// caller puts the id of a row moved within the list in the ref returned.
function useReorderFocus(
  listRef: RefObject<HTMLUListElement | null>,
  zone: ReorderZone | undefined,
): RefObject<string | undefined> {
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
  }, [join, zoneKey, zoneArea, listRef]);
  useLayoutEffect(() => {
    const id = focusRef.current;
    if (id !== undefined) {
      const handle = reorderHandle(listRef.current, id);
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
    const handle = reorderHandle(listRef.current, arrival);
    if (handle !== undefined) {
      if (document.activeElement === document.body) {
        handle.focus();
      }
      group?.arrive(zoneKey, undefined);
    }
  });
  return focusRef;
}

export { reorderHandle, useReorderFocus };
