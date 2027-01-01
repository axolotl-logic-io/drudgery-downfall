"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";

function reorderHandle(list: HTMLUListElement | null, item: string): HTMLButtonElement | undefined {
  const row = Array.from(list?.children ?? []).find(
    (each) => each.getAttribute("data-reorder-item") === item,
  );
  return row?.querySelector<HTMLButtonElement>("[data-reorder-handle]:enabled") ?? undefined;
}

function useReorderFocus(
  listRef: RefObject<HTMLUListElement | null>,
): RefObject<string | undefined> {
  const focusRef = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const id = focusRef.current;
    if (id === undefined) {
      return;
    }
    const handle = reorderHandle(listRef.current, id);
    handle?.focus();
    if (handle !== undefined) {
      focusRef.current = undefined;
    }
  });
  return focusRef;
}

export { reorderHandle, useReorderFocus };
