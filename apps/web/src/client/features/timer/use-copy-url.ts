"use client";

import { useCallback, useRef } from "react";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

// Copies url to the clipboard, then says in a notice whether it worked.
// failed is the notice for a clipboard that refuses. A later copy, or
// forget, drops the notice of a copy still in progress.
function useCopyUrl(
  url: string,
  failed: string,
): { readonly copy: () => void; readonly forget: () => void } {
  const show = useNotification();
  const attemptRef = useRef(0);
  const write = useCallback(async (): Promise<void> => {
    const attempt = attemptRef.current + 1;
    attemptRef.current = attempt;
    let message: string = TIMER_COPY.copied;
    let error = false;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      message = failed;
      error = true;
    }
    if (attemptRef.current === attempt) {
      show(message, { error });
    }
  }, [failed, show, url]);
  const copy = useCallback((): void => {
    reportAsyncEventFailure(write());
  }, [write]);
  const forget = useCallback((): void => {
    attemptRef.current += 1;
    show(undefined);
  }, [show]);
  return { copy, forget };
}

export { useCopyUrl };
