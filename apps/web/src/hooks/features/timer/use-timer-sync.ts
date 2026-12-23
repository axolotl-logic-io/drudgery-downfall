import { useEffect } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";

const SYNC_INTERVAL_MS = 5000;
const IDLE_SYNC_INTERVAL_MS: number = MS_PER_MINUTE;

// Keep an open timer in sync with the account that started it. Poll
// quickly only while shouldPollQuickly, and never from a hidden tab.
function useTimerSync(
  path: string | undefined,
  onData: (data: unknown) => void,
  shouldPollQuickly = true,
): void {
  useEffect((): (() => void) | undefined => {
    if (path === undefined) {
      return undefined;
    }
    const url = new URL(path, globalThis.location.href);
    const request = new AbortController();
    let isRefreshing = false;
    async function refresh(): Promise<void> {
      if (isRefreshing) {
        return;
      }
      isRefreshing = true;
      try {
        const response = await fetch(url, { signal: request.signal });
        if (response.ok) {
          const data: unknown = await response.json();
          if (!request.signal.aborted) {
            onData(data);
          }
        }
      } catch {
        // Keep showing the last schedule while the device reconnects.
      }
      isRefreshing = false;
    }
    function sync(): void {
      if (!document.hidden) {
        reportAsyncEventFailure(refresh());
      }
    }
    const intervalMs = shouldPollQuickly
      ? SYNC_INTERVAL_MS
      : IDLE_SYNC_INTERVAL_MS;
    const interval = setInterval(sync, intervalMs);
    document.addEventListener("visibilitychange", sync);
    globalThis.addEventListener("focus", sync);
    return (): void => {
      request.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
      globalThis.removeEventListener("focus", sync);
    };
  }, [path, onData, shouldPollQuickly]);
}

export { useTimerSync };
