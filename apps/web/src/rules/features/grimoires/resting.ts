// A grimoire that isn't deleted rests once nothing has happened in it for
// RESTING_DAYS.
import { RESTING_DAYS } from "@/constants/features/grimoires/grimoires.ts";
import { MS_PER_DAY, MS_PER_SECOND } from "@/constants/shared/time.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";

interface Activity {
  readonly status: GrimoireStatus;
  readonly lastActive: Date;
}

function isResting({ status, lastActive }: Activity, now: Date): boolean {
  return (
    status === "active" &&
    now.getTime() - lastActive.getTime() >= RESTING_DAYS * MS_PER_DAY
  );
}

// Seconds until the grimoire starts to rest, or undefined when it already
// rests or never will.
function secondsToRest(
  { status, lastActive }: Activity,
  now: Date,
): number | undefined {
  const left = lastActive.getTime() + RESTING_DAYS * MS_PER_DAY - now.getTime();
  if (status !== "active" || left <= 0) {
    return undefined;
  }
  return Math.ceil(left / MS_PER_SECOND);
}

export { isResting, secondsToRest };
