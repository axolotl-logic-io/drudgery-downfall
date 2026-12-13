import { useEffect } from "react";
import { reportAsyncEventFailure } from "@/components/async-event.ts";

const SYNC_INTERVAL_MS = 5000;

// Keep an open timer in sync with the account that started it.
function useTimerSync(path: string, receive: (data: unknown) => void): void {
  useEffect(() => {
    const request = new AbortController();
    let pending = false;
    async function refresh(): Promise<void> {
      if (pending) {
        return;
      }
      pending = true;
      try {
        const response = await fetch(path, { signal: request.signal });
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
      reportAsyncEventFailure(refresh());
    }
    const interval = setInterval(sync, SYNC_INTERVAL_MS);
    document.addEventListener("visibilitychange", sync);
    globalThis.addEventListener("focus", sync);
    return (): void => {
      request.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
      globalThis.removeEventListener("focus", sync);
    };
  }, [path, receive]);
}

export { useTimerSync };
