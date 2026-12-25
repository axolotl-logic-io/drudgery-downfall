import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

type ReloadStampStorage = Pick<Storage, "getItem" | "setItem">;

const RELOAD_STAMP_KEY = "newer-build-reload";

const RELOAD_WINDOW_MS: number = MS_PER_MINUTE;

function sessionStorageOrNull(): ReloadStampStorage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

function hasReloadedRecently(stamp: string | null, time: number): boolean {
  if (stamp === null) {
    return false;
  }
  const lastReload = Number(stamp);
  return Number.isFinite(lastReload) && time - lastReload < RELOAD_WINDOW_MS;
}

function reloadForNewerBuild(
  storage: ReloadStampStorage | null = sessionStorageOrNull(),
  reload: () => void = () => {
    location.reload();
  },
  now: () => number = systemNowMs,
): void {
  if (storage === null) {
    return;
  }
  const time = now();
  try {
    if (hasReloadedRecently(storage.getItem(RELOAD_STAMP_KEY), time)) {
      return;
    }
    storage.setItem(RELOAD_STAMP_KEY, String(time));
  } catch {
    return;
  }
  reload();
}

export { reloadForNewerBuild };
