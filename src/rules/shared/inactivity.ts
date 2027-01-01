import { MS_PER_DAY } from "@/shared/constants/time.ts";

/** How long until the last activity is this many days old, or 0 if it is. */
function msUntilInactive(lastActive: Date, now: Date, days: number): number {
  return Math.max(0, lastActive.getTime() + days * MS_PER_DAY - now.getTime());
}

export { msUntilInactive };
