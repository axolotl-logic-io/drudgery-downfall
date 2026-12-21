"use client";

import {
  startTransition,
  useCallback,
  useLayoutEffect,
  useOptimistic,
  useRef,
} from "react";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { PinActionResult } from "@/shared/contracts/pins.ts";

interface PinSaver<Pin, Change> {
  readonly pins: readonly Pin[];
  // Shows the change at once and saves it with write. Resolves to whether
  // it saved, after notifying why when it did not.
  readonly save: (
    change: Change,
    write: () => Promise<PinActionResult>,
  ) => Promise<boolean>;
  // Called before a pinned card unpins id: once its card is gone, focus
  // moves to id's pin in the table at place.
  readonly refocus: (id: string) => void;
}

// The pins of a page of pinned cards over a table of everything that can
// be pinned, as the Grimoires page and Home arrange them.
function usePinSaver<Pin extends { readonly id: string }, Change>(
  saved: readonly Pin[],
  reduce: (pins: readonly Pin[], change: Change) => readonly Pin[],
  place: string,
  failed: string,
): PinSaver<Pin, Change> {
  const [pins, changePins] = useOptimistic(saved, reduce);
  const notify = useNotification();
  const focusRef = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const id = focusRef.current;
    if (id === undefined || pins.some((each) => each.id === id)) {
      return;
    }
    focusRef.current = undefined;
    if (document.activeElement === document.body) {
      document
        .querySelector<HTMLButtonElement>(
          `[data-place="${place}"][data-pin-toggle="${id}"]`,
        )
        ?.focus();
    }
  });
  const save = useCallback(
    (change: Change, write: () => Promise<PinActionResult>): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        notify(undefined);
        startTransition(async () => {
          changePins(change);
          try {
            const result = await write();
            if (!result.ok) {
              notify(result.message ?? failed, { error: true });
            }
            resolve(result.ok);
          } catch {
            notify(failed, { error: true });
            resolve(false);
          }
        });
      }),
    [changePins, failed, notify],
  );
  const refocus = useCallback((id: string): void => {
    focusRef.current = id;
  }, []);
  return { pins, save, refocus };
}

export { usePinSaver };
