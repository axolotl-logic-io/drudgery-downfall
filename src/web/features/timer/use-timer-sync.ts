import { SHARED_SCHEDULE, type SharedSchedule } from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { usePolledJson } from "@/web/shared/use-polled-json.ts";

const SHARED_SYNC_INTERVAL_MS = 30_000;
const OWN_TIMER_PATH = "/api/timer";

// With an interval, it also asks as the page opens.
function useTimerSync(
  account: UserId | undefined,
  onShared: (shared: SharedSchedule, signal: AbortSignal) => void | Promise<void>,
  intervalMs?: number,
): void {
  usePolledJson(
    account && `/api/timer/${account}`,
    async (data, signal) => {
      const shared = SHARED_SCHEDULE.safeParse(data).data;
      if (shared !== undefined) {
        await onShared(shared, signal);
      }
    },
    intervalMs,
  );
}

/**
 * Follows the account's own timer during a live fight, which time or someone
 * else's hit can end. The page has the fight from the site or from another tab,
 * so it doesn't ask at once.
 */
function useFightSync(isInFight: boolean, receive: (data: unknown) => void): void {
  usePolledJson(isInFight ? OWN_TIMER_PATH : undefined, receive, SHARED_SYNC_INTERVAL_MS, true);
}

export { OWN_TIMER_PATH, SHARED_SYNC_INTERVAL_MS, useFightSync, useTimerSync };
