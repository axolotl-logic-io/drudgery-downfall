import { useEffect, useEffectEvent } from "react";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { ifPageShown, whenPageShown } from "@/web/shared/page-shown.ts";

async function fetchJson(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(new URL(path, globalThis.location.href), {
    signal,
  });
  return response.ok ? await response.json() : undefined;
}

/**
 * Asks for the path again each time the page is shown. With an interval, it also
 * asks as the page opens, unless the page already has a fresh answer. It passes on
 * `undefined` when the site has no answer.
 */
function usePolledJson(
  path: string | undefined,
  onData: (data: unknown, signal: AbortSignal) => void | Promise<void>,
  intervalMs?: number,
  hasFreshAnswer = false,
): void {
  const receive = useEffectEvent(onData);
  // react-doctor-disable-next-line react-doctor/no-fetch-in-effect -- it polls, one request at a time, and stops with the effect
  useEffect((): (() => void) | undefined => {
    if (path === undefined) {
      return undefined;
    }
    const from = path;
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
        const data = await fetchJson(from, signal);
        if (!signal.aborted) {
          await receive(data, signal);
        }
      } catch {
        // Keep showing the last answer.
      }
      isRefreshing = false;
    }
    function sync(): void {
      reportAsyncEventFailure(refresh());
    }
    if (intervalMs !== undefined) {
      if (!hasFreshAnswer) {
        ifPageShown(sync);
      }
      interval = setInterval(ifPageShown, intervalMs, sync);
    }
    const stopListening = whenPageShown(sync, ["focus", "online"]);
    return (): void => {
      request.abort();
      clearInterval(interval);
      stopListening();
    };
  }, [path, intervalMs, hasFreshAnswer]);
}

export { fetchJson, usePolledJson };
