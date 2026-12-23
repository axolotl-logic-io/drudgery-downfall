import type { Activity } from "@/domain/health/health.ts";
import type { UserId } from "@/domain/ids.ts";
import { readShell } from "@/server/db/features/shell/shell-reads.ts";

// The user's activity now, from the read that every page's header makes.
async function readActivityNow(user: UserId): Promise<Activity> {
  const { activity } = await readShell(user);
  return activity;
}

export { readActivityNow };
