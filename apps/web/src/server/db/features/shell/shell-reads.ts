// What every signed-in page shows around its content: the experience and
// health behind the header's notices, and the schedule that colors the
// header. One statement reads it all, and one cache entry keeps it, so the
// header and the page share it. The timer is a read of its own
// (src/server/db/features/timer/current-timer-reads.ts), so a timer that
// starts doesn't make the activity replay again.

import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  replayOf,
  replayQuery,
} from "@/server/db/features/health/activity-replay.ts";
import {
  SCHEDULE_ROWS,
  SCHEDULES_COLUMN,
  type ScheduledPassage,
  scheduledPassagesOf,
} from "@/server/db/features/schedules/scheduled-passages.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

interface Shell {
  readonly activity: Activity;
  readonly schedules: readonly ScheduledPassage[];
}

const SHELL_ROW = z.object({ schedules: SCHEDULE_ROWS });

// Kept until the first midnight of the user or of an owner whose grimoire
// it reads, and until a write to any of those grimoires or the account.
async function readShell(user: UserId): Promise<Shell> {
  "use cache";
  return await withAppErrors("readShell", async () => {
    const { rows } = await getDb().execute(
      replayQuery(user, {}, [sql`${SCHEDULES_COLUMN} as schedules`]),
    );
    const { activity, questIds, secondsLeft } = replayOf(rows[0]);
    const { schedules } = SHELL_ROW.parse(rows[0]);
    keepRead(user, questIds, { secondsLeft });
    return { activity, schedules: scheduledPassagesOf(schedules) };
  });
}

export { readShell };
