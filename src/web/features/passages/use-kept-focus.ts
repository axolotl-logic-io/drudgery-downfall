import { useCallback, useLayoutEffect, useRef } from "react";
import type { TaskChange } from "@/domain/features/passages/task.ts";

interface LeavingRow {
  readonly row: Element;
  readonly others: readonly Element[];
}

function firstControl(row: Element | undefined): HTMLElement | null {
  return row?.querySelector<HTMLElement>("input, a, button") ?? null;
}

function useKeptFocus(fallback: () => HTMLElement | null): (change: TaskChange) => void {
  const leavingRef = useRef<LeavingRow | undefined>(undefined);
  useLayoutEffect(() => {
    const leaving = leavingRef.current;
    if (leaving === undefined || leaving.row.isConnected) {
      return;
    }
    const next = leaving.others.find((row) => row.isConnected);
    const target = firstControl(next) ?? fallback();
    if (target?.matches(":disabled") === true) {
      return;
    }
    leavingRef.current = undefined;
    if (document.activeElement === document.body) {
      target?.focus();
    }
  });
  return useCallback(({ kind }: TaskChange): void => {
    leavingRef.current = undefined;
    const row = document.activeElement?.closest("li, tr") ?? undefined;
    if (row === undefined || (kind !== "check" && kind !== "remove")) {
      return;
    }
    const rows = [...(row.parentElement?.children ?? [])];
    const at = rows.indexOf(row);
    leavingRef.current = {
      row,
      others: [...rows.slice(at + 1), ...rows.slice(0, at).toReversed()],
    };
  }, []);
}

export { useKeptFocus };
