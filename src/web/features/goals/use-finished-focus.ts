import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import type { TaskId } from "@/domain/features/passages/task.ts";

interface FollowedRow {
  readonly id: TaskId;
  readonly row: Element;
  /** The rows to go to if the task leaves the page, nearest first. */
  readonly others: readonly Element[];
}

interface FinishedFocus {
  readonly pageRef: RefObject<HTMLDivElement | null>;
  /** Call this just before a change that can move the task's row or take it away. */
  readonly follow: (id: TaskId) => void;
}

/** The rows of the finished tasks, which name their task in `data-finished`. */
function findRow(page: HTMLElement | null, id: TaskId): FollowedRow | undefined {
  const rows = [...(page?.querySelectorAll("[data-finished]") ?? [])];
  const at = rows.findIndex((row) => row.getAttribute("data-finished") === id);
  const row = rows[at];
  return row && { id, row, others: [...rows.slice(at + 1), ...rows.slice(0, at).toReversed()] };
}

/**
 * Keeps focus on a finished task whose row moves to another week, also when a
 * refused change moves it back. If the task leaves, focus goes to the nearest one.
 */
function useFinishedFocus(): FinishedFocus {
  const pageRef = useRef<HTMLDivElement>(null);
  const followedRef = useRef<FollowedRow | undefined>(undefined);
  useLayoutEffect(() => {
    const followed = followedRef.current;
    if (followed === undefined || followed.row.isConnected) {
      return;
    }
    const moved = findRow(pageRef.current, followed.id);
    followedRef.current = moved;
    if (document.activeElement !== document.body) {
      return;
    }
    const next = followed.others.find((row) => row.isConnected);
    const target =
      moved?.row.querySelector<HTMLElement>("button") ?? next?.querySelector<HTMLElement>("a");
    (target ?? pageRef.current)?.focus();
  });
  const follow = useCallback((id: TaskId): void => {
    followedRef.current = findRow(pageRef.current, id);
  }, []);
  return { pageRef, follow };
}

export { useFinishedFocus };
