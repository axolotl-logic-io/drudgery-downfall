"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useRef, useState } from "react";
import { type Drop, type Point, rowAt } from "@/web/base/placement-target.ts";
import type { Direction, Drag, Reorder } from "@/web/base/reorder-context.ts";
import { useReorderFocus } from "@/web/base/use-reorder-focus.ts";

function itemIds(list: HTMLElement | null): string[] {
  return Array.from(list?.children ?? [], (row) => row.getAttribute("data-reorder-item")).filter(
    (id) => id !== null,
  );
}

interface ReorderOptions {
  readonly onMove?: ((id: string, target: string | undefined) => Promise<boolean>) | undefined;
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
  { onMove, tree }: ReorderOptions,
): {
  /** Undefined if nothing can move. */
  readonly reorder: Reorder | undefined;
  /** What a screen reader says about the last move. */
  readonly announcement: string;
} {
  const t = useTranslations();
  const [drag, setDrag] = useState<Drag | undefined>(undefined);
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
      focusRef.current = id;
      report(onMove(id, destination.target), t("reorder.reordered"));
    }
  }
  function move(point: Point): void {
    if (listRef.current === null || activeRef.current === undefined) {
      return;
    }
    const { id } = activeRef.current;
    show({ id, destination: rowAt(listRef.current, id, point) });
  }
  function drop(): void {
    const { current } = activeRef;
    if (current?.destination !== undefined) {
      place(current.id, current.destination);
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
  const reorder: Reorder | undefined =
    onMove === undefined && tree === undefined
      ? undefined
      : { drag, start, move, drop, cancel, keyboard };
  return { reorder, announcement };
}

export type { ReorderOptions };
export { useReorder };
