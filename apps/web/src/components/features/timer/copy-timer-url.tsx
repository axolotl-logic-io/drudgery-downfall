"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { useCopyUrl } from "@/hooks/features/timer/use-copy-url.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";

// Copies the link to the account's own timer page, so others can open it
// and follow the account's timer.
function CopyTimerUrl({ account }: { readonly account: UserId }): JSX.Element {
  const hydrated = useIsHydrated();
  let url = "";
  if (hydrated) {
    url = new URL(sharedTimerPath(account), globalThis.location.origin).href;
  }
  const { copy } = useCopyUrl(url, TIMER_COPY.copyTimerUrlFailed(url));
  return (
    <Button variant="row" icon="link" disabled={url === ""} onClick={copy}>
      {TIMER_COPY.copyTimerUrl}
    </Button>
  );
}

export { CopyTimerUrl };
