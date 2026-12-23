import { useEffect } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";

const SYNC_INTERVAL_MS = 5000;
const IDLE_SYNC_INTERVAL_MS = 60_000;

// Keep an open timer in sync with the account that started it. Poll
// quickly only while shouldPollQuickly, and never from a hidden tab.
function useTimerSync(
  path: string | undefined,
  receive: (data: unknown) => void,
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
            receive(data);
          }
        }
      } catch {
        // Keep showing the last schedule while the device reconnects.
      } finally {
        isRefreshing = false;
      }
    }
    function sync(): void {
      if (!document.hidden) {
        reportAsyncEventFailure(refresh());
      }
    }
    let intervalMs = IDLE_SYNC_INTERVAL_MS;
    if (shouldPollQuickly) {
      intervalMs = SYNC_INTERVAL_MS;
    }
    const interval = setInterval(sync, intervalMs);
    document.addEventListener("visibilitychange", sync);
    globalThis.addEventListener("focus", sync);
    return (): void => {
      request.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
      globalThis.removeEventListener("focus", sync);
    };
  }, [path, receive, shouldPollQuickly]);
}

export { useTimerSync };
