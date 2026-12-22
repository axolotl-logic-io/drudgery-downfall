"use client";

import {
  startTransition,
  useCallback,
  useLayoutEffect,
  useOptimistic,
  useRef,
} from "react";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { PinActionResult } from "@/shared/contracts/pins.ts";
import type {
  PinChange,
  PinEdge,
} from "@/shared/domain/passages/passage-pin-layout.ts";

interface PinSaver<Id extends string, Pin, Change> {
  readonly pins: readonly Pin[];
  // Shows the change at once and saves it with write. Resolves to whether
  // it saved, after notifying why when it did not.
  readonly save: (
    change: Change | PinChange<Id>,
    write: () => Promise<PinActionResult>,
  ) => Promise<boolean>;
  readonly pin: (id: Id, pinned: boolean) => void;
  readonly move: (
    id: string,
    target: string | undefined,
    edge?: PinEdge,
  ) => Promise<boolean>;
}

// The pins of a page of pinned cards over a table of everything that can
// be pinned. Change is any change the page makes besides pins and moves.
function usePinSaver<
  Id extends string,
  Pin extends { readonly id: Id },
  Change = never,
>({
  saved,
  reduce,
  write,
  place,
  failed,
}: {
  readonly saved: readonly Pin[];
  readonly reduce: (
    pins: readonly Pin[],
    change: Change | PinChange<Id>,
  ) => readonly Pin[];
  readonly write: (change: PinChange<Id>) => Promise<PinActionResult>;
  // The table's place, where focus goes once an unpinned card is gone.
  readonly place: string;
  readonly failed: string;
}): PinSaver<Id, Pin, Change> {
  const [pins, changePins] = useOptimistic(saved, reduce);
  const notify = useNotification();
  const unpinnedRef = useRef<Id | undefined>(undefined);
  useLayoutEffect(() => {
    const id = unpinnedRef.current;
    if (id === undefined || pins.some((each) => each.id === id)) {
      return;
    }
    unpinnedRef.current = undefined;
    if (document.activeElement === document.body) {
      document
        .querySelector<HTMLButtonElement>(
          `[data-place="${place}"][data-pin-toggle="${id}"]`,
        )
        ?.focus();
    }
  });
  const save = useCallback(
    (
      change: Change | PinChange<Id>,
      send: () => Promise<PinActionResult>,
    ): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        notify(undefined);
        startTransition(async () => {
          changePins(change);
          try {
            const result = await send();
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
  const pin = useCallback(
    (id: Id, pinned: boolean): void => {
      if (!pinned) {
        unpinnedRef.current = id;
      }
      const change = { kind: "pin", id, pinned } as const;
      reportAsyncEventFailure(save(change, () => write(change)));
    },
    [save, write],
  );
  const move = useCallback(
    (
      id: string,
      target: string | undefined,
      edge?: PinEdge,
    ): Promise<boolean> => {
      const source = pins.find((each) => each.id === id)?.id;
      const destination = pins.find((each) => each.id === target)?.id;
      if (source === undefined || destination !== target) {
        return Promise.resolve(false);
      }
      const change = {
        kind: "move",
        id: source,
        target: destination,
        edge,
      } as const;
      return save(change, () => write(change));
    },
    [pins, save, write],
  );
  return { pins, save, pin, move };
}

export { usePinSaver };
