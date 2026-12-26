"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/client/base/button.tsx";
import { useCopyUrl } from "@/client/features/timer/use-copy-url.ts";
import { sharedTimerPath } from "@/client/shared/features/timer/shared-timer-path.ts";
import { useIsHydrated } from "@/client/shared/use-hydrated.ts";
import type { UserId } from "@/domain/shared/ids.ts";

function CopyTimerUrl({ account }: { readonly account: UserId }): JSX.Element {
  const t = useTranslations();
  const hydrated = useIsHydrated();
  const url = hydrated
    ? new URL(sharedTimerPath(account), globalThis.location.origin).href
    : "";
  const { copy } = useCopyUrl(url, t("timer.copyTimerUrlFailed", { url }));
  return (
    <Button variant="row" icon="link" disabled={url === ""} onClick={copy}>
      {t("timer.copyTimerUrl")}
    </Button>
  );
}

export { CopyTimerUrl };
