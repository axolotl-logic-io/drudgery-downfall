import { useEffect, useEffectEvent } from "react";
import { SHARED_SCHEDULE, type SharedSchedule } from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";

const SHARED_SYNC_INTERVAL_MS = 30_000;

async function fetchTimer(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(new URL(path, globalThis.location.href), {
    signal,
  });
  return response.ok ? await response.json() : undefined;
}

// With an interval, it also asks as the page opens.
function useTimerSync(
  account: UserId | undefined,
  onShared: (shared: SharedSchedule, signal: AbortSignal) => void | Promise<void>,
  intervalMs?: number,
): void {
  const receive = useEffectEvent(onShared);
  // react-doctor-disable-next-line react-doctor/no-fetch-in-effect -- it polls, one request at a time, and stops with the effect
  useEffect((): (() => void) | undefined => {
    if (account === undefined) {
      return undefined;
    }
    const path = `/api/timer/${account}`;
    const request = new AbortController();
    const { signal } = request;
    let isRefreshing = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    async function refresh(): Promise<void> {
      if (isRefreshing) {
        return;
      }
      isRefreshing = true;
      try {
        const data = await fetchTimer(path, signal);
        const shared = SHARED_SCHEDULE.safeParse(data).data;
        if (shared !== undefined && !signal.aborted) {
          await receive(shared, signal);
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
    if (intervalMs !== undefined) {
      sync();
      interval = setInterval(sync, intervalMs);
    }
    document.addEventListener("visibilitychange", sync, { signal });
    globalThis.addEventListener("focus", sync, { signal });
    globalThis.addEventListener("online", sync, { signal });
    return (): void => {
      request.abort();
      clearInterval(interval);
    };
  }, [account, intervalMs]);
}

export { fetchTimer, SHARED_SYNC_INTERVAL_MS, useTimerSync };
