"use client";

import { useTranslations } from "next-intl";
import { useCallback, useRef } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

function useCopyUrl(
  url: string,
  failed: string,
): { readonly copy: () => void; readonly forget: () => void } {
  const t = useTranslations();
  const show = useNotification();
  const attemptRef = useRef(0);
  async function write(): Promise<void> {
    const attempt = attemptRef.current + 1;
    attemptRef.current = attempt;
    let message: string = t("timer.copied");
    let hasFailed = false;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      message = failed;
      hasFailed = true;
    }
    if (attemptRef.current === attempt) {
      show(message, { error: hasFailed });
    }
  }
  function copy(): void {
    reportAsyncEventFailure(write());
  }
  const forget = useCallback((): void => {
    attemptRef.current += 1;
    show(undefined);
  }, [show]);
  return { copy, forget };
}

export { useCopyUrl };
