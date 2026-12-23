// An Active grimoire rests once nothing has happened in it for RESTING_DAYS.
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";

const SECOND_MS = 1000;
const DAY_MS = 86_400_000;
const RESTING_DAYS = 30;

interface Activity {
  readonly status: GrimoireStatus;
  readonly lastActive: Date;
}

// Whole days since the grimoire's last activity.
function daysQuiet(lastActive: Date, now: Date): number {
  return Math.max(
    0,
    Math.floor((now.getTime() - lastActive.getTime()) / DAY_MS),
  );
}

function isResting({ status, lastActive }: Activity, now: Date): boolean {
  return status === "active" && daysQuiet(lastActive, now) >= RESTING_DAYS;
}

// Seconds until the grimoire starts to rest, or undefined when it already
// rests or never will.
function secondsToRest(
  { status, lastActive }: Activity,
  now: Date,
): number | undefined {
  const left = lastActive.getTime() + RESTING_DAYS * DAY_MS - now.getTime();
  if (status !== "active" || left <= 0) {
    return undefined;
  }
  return Math.ceil(left / SECOND_MS);
}

export { daysQuiet, isResting, secondsToRest };
