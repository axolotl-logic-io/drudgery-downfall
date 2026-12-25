"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import type { UserId } from "@/domain/shared/ids.ts";
import { useCopyUrl } from "@/hooks/features/timer/use-copy-url.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";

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
