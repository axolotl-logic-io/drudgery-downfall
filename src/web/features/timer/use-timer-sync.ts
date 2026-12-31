import { SHARED_SCHEDULE, type SharedSchedule } from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { usePolledJson } from "@/web/shared/use-polled-json.ts";

const SHARED_SYNC_INTERVAL_MS = 30_000;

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

export { SHARED_SYNC_INTERVAL_MS, useTimerSync };
