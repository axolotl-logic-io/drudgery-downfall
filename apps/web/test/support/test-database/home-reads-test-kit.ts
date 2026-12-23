// The parts of what Home reads, for a test to check what a write saved as its
// user sees it. The user's own day is UTC's.
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readHome } from "@/server/db/features/home/home-reads.ts";

async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  return (await readHome(user, "UTC")).pins;
}

// The streaks at an instant, now unless given.
async function readStreakGrimoires(
  user: UserId,
  at?: Date,
): Promise<readonly StreakGrimoire[]> {
  return (await readHome(user, "UTC", at)).streaks;
}

async function readStreakTaskPassages(
  user: UserId,
): Promise<StreakTaskPassages> {
  return (await readHome(user, "UTC")).taskPassages;
}

export { readHomePins, readStreakGrimoires, readStreakTaskPassages };
