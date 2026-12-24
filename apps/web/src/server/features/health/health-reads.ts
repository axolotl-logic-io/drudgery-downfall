// The user's activity: the experience and health behind the header's notices
// on every signed-in page, and what Home, Profile and the Badlands show of
// them. One cache entry keeps it, so the header and the page share it. The
// timer is a read of its own
// (src/server/features/timer/current-timer-reads.ts), so a timer that starts
// doesn't make the activity replay again.

import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// The user's activity now. Kept until the first midnight of the user or of an
// owner whose grimoire it reads, and until a write to any of those grimoires
// or the account.
async function readActivityNow(user: UserId): Promise<Activity> {
  "use cache";
  return await withAppErrors("readActivityNow", async () => {
    const { activity, grimoireIds, secondsLeft } = await replayFrom(
      getDb(),
      user,
      {},
    );
    keepRead(user, grimoireIds, { secondsLeft });
    return activity;
  });
}

export { readActivityNow };
