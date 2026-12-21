"use client";

import type { JSX } from "react";
import { useCopyUrl } from "@/client/features/timer/use-copy-url.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { useHydrated } from "@/client/shared/use-hydrated.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";

// Copies the link to the account's own timer page, so others can open it
// and follow the account's timer.
function CopyTimerUrl({ account }: { readonly account: UserId }): JSX.Element {
  const hydrated = useHydrated();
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
