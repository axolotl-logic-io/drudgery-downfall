import type { UserId } from "@/domain/shared/ids.ts";

// Each export holds one of the pool's ten connections until its download ends.
const EXPORTS_AT_ONCE = 2;

const running = new Set<UserId>();

/** Returns what to call when the export ends, or nothing when it can't start. */
function startExport(user: UserId): (() => void) | undefined {
  if (running.has(user) || running.size >= EXPORTS_AT_ONCE) {
    return undefined;
  }
  running.add(user);
  return () => {
    running.delete(user);
  };
}

export { EXPORTS_AT_ONCE, startExport };
