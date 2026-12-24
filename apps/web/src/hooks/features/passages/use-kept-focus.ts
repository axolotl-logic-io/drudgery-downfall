import { useCallback, useLayoutEffect, useRef } from "react";
import type { TaskChange } from "@/domain/features/passages/task.ts";

interface LeavingRow {
  readonly row: Element;
  // The list's other rows, in the order to try them.
  readonly others: readonly Element[];
}

// A row's checkbox, or its first button in a passage without checkboxes.
function firstControl(row: Element | undefined): HTMLElement | null {
  return row?.querySelector<HTMLElement>("input, button") ?? null;
}

// Keeps focus in a list of tasks when a task checked off, unchecked or removed
// leaves the list with it: on the next row's first control, else the one
// before it, else the fallback. Call the function it returns before each change
// runs. A row that stays keeps its focus, and focus the user has moved stays.
function useKeptFocus(
  fallback: () => HTMLElement | null,
): (change: TaskChange) => void {
  const leavingRef = useRef<LeavingRow | undefined>(undefined);
  useLayoutEffect(() => {
    const leaving = leavingRef.current;
    if (leaving === undefined || leaving.row.isConnected) {
      return;
    }
    const next = leaving.others.find((row) => row.isConnected);
    const target = firstControl(next) ?? fallback();
    // A row's buttons are disabled until the change is saved.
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
    const row = document.activeElement?.closest("li") ?? undefined;
    // The other changes keep the row, or leave focus to their own dialog.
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
