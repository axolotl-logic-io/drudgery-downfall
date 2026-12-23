// What every signed-in page shows around its content: the experience and
// health behind the header's notices, and the schedule that colors the
// header. One statement reads it all, and one cache entry keeps it, so the
// header and the page share it. The timer is a read of its own
// (src/server/features/timer/current-timer-reads.ts), so a timer that
// starts doesn't make the activity replay again.

import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayWith } from "@/server/features/health/activity-replay.ts";
import {
  SCHEDULES_COLUMN,
  type ScheduledPassage,
} from "@/server/features/schedules/scheduled-passages.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface Shell {
  readonly activity: Activity;
  readonly schedules: readonly ScheduledPassage[];
}

// Kept until the first midnight of the user or of an owner whose grimoire
// it reads, and until a write to any of those grimoires or the account.
async function readShell(user: UserId): Promise<Shell> {
  "use cache";
  return await withAppErrors("readShell", async () => {
    const { replay, more: schedules } = await replayWith(
      getDb(),
      user,
      {},
      SCHEDULES_COLUMN,
    );
    const { activity, grimoireIds, secondsLeft } = replay;
    keepRead(user, grimoireIds, { secondsLeft });
    return { activity, schedules };
  });
}

export { readShell };
