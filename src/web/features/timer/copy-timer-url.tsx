"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { UserId } from "@/domain/shared/ids.ts";
import { Button } from "@/web/base/button.tsx";
import { sharedTimerPath } from "@/web/shared/features/timer/shared-timer-path.ts";
import { useCopy } from "@/web/shared/use-copy.ts";
import { useFullUrl } from "@/web/shared/use-full-url.ts";

function CopyTimerUrl({ account }: { readonly account: UserId }): JSX.Element {
  const t = useTranslations();
  const url = useFullUrl(sharedTimerPath(account));
  const { copy } = useCopy(url, {
    copied: t("timer.copied"),
    failed: t("timer.copyTimerUrlFailed", { url }),
  });
  return (
    <Button variant="row" icon="link" disabled={url === ""} onClick={copy}>
      {t("timer.copyTimerUrl")}
    </Button>
  );
}

export { CopyTimerUrl };
