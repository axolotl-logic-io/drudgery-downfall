import { useEffect } from "react";
import { reportAsyncEventFailure } from "@/shared/browser/async-event.ts";

const SYNC_INTERVAL_MS = 5000;
const IDLE_SYNC_INTERVAL_MS = 60_000;

// Keep an open timer in sync with the account that started it. Poll
// quickly only while `fast`, and never from a hidden tab.
function useTimerSync(
  path: string | undefined,
  receive: (data: unknown) => void,
  fast = true,
): void {
  useEffect(() => {
    if (path === undefined) {
      return;
    }
    const url = new URL(path, globalThis.location.href);
    const request = new AbortController();
    let pending = false;
    async function refresh(): Promise<void> {
      if (pending) {
        return;
      }
      pending = true;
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
        pending = false;
      }
    }
    function sync(): void {
      if (!document.hidden) {
        reportAsyncEventFailure(refresh());
      }
    }
    let intervalMs = IDLE_SYNC_INTERVAL_MS;
    if (fast) {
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
  }, [path, receive, fast]);
}

export { useTimerSync };
