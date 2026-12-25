import { useEffect } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";

const SYNC_INTERVAL_MS: number = MS_PER_MINUTE;
const SHARED_SYNC_INTERVAL_MS = 5000;

function useTimerSync(
  path: string | undefined,
  onData: (data: unknown) => void,
  intervalMs: number,
): void {
  useEffect((): (() => void) | undefined => {
    if (path === undefined) {
      return undefined;
    }
    const url = new URL(path, globalThis.location.href);
    const request = new AbortController();
    let isRefreshing = false;
    let isSignedOut = false;
    async function refresh(): Promise<void> {
      if (isRefreshing) {
        return;
      }
      isRefreshing = true;
      try {
        const response = await fetch(url, { signal: request.signal });
        isSignedOut = response.status === HTTP_STATUS.unauthorized;
        if (response.ok) {
          const data: unknown = await response.json();
          if (!request.signal.aborted) {
            onData(data);
          }
        }
      } catch {
        // Keep showing the last schedule.
      }
      isRefreshing = false;
    }
    function sync(): void {
      if (!document.hidden) {
        reportAsyncEventFailure(refresh());
      }
    }
    const interval = setInterval(() => {
      if (!isSignedOut) {
        sync();
      }
    }, intervalMs);
    document.addEventListener("visibilitychange", sync);
    globalThis.addEventListener("focus", sync);
    return (): void => {
      request.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
      globalThis.removeEventListener("focus", sync);
    };
  }, [path, onData, intervalMs]);
}

export { SHARED_SYNC_INTERVAL_MS, SYNC_INTERVAL_MS, useTimerSync };
