"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { useLatestAttempt } from "@/web/shared/use-latest-attempt.ts";
import { useNotification } from "@/web/shared/use-notification.ts";

function useCopyUrl(
  url: string,
  failed: string,
): { readonly copy: () => void; readonly forget: () => void } {
  const t = useTranslations();
  const show = useNotification();
  const startAttempt = useLatestAttempt();
  async function write(): Promise<void> {
    const isLatest = startAttempt();
    let message: string = t("timer.copied");
    let hasFailed = false;
    try {
      await navigator.clipboard.writeText(url);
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

export { useCopyUrl };
