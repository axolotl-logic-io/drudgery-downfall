import { useCallback } from "react";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { useLatestAttempt } from "@/web/shared/use-latest-attempt.ts";
import { useNotification } from "@/web/shared/use-notification.ts";

function useCopy(
  text: string,
  { copied, failed }: { readonly copied: string; readonly failed: string },
): { readonly copy: () => void; readonly forget: () => void } {
  const show = useNotification();
  const startAttempt = useLatestAttempt();
  async function write(): Promise<void> {
    const isLatest = startAttempt();
    let message = copied;
    let hasFailed = false;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      message = failed;
      hasFailed = true;
    }
    if (isLatest()) {
      show(message, { error: hasFailed });
    }
  }
  function copy(): void {
    reportAsyncEventFailure(write());
  }
  const forget = useCallback((): void => {
    startAttempt();
    show(undefined);
  }, [show, startAttempt]);
  return { copy, forget };
}

export { useCopy };
