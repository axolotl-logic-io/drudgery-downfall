import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

async function readActivityNow(user: UserId): Promise<Activity> {
  "use cache";
  return await withAppErrors(
    "readActivityNow",
    async () => {
      const { activity, grimoireIds, secondsLeft } = await replayFrom(
        getDb(),
        user,
        {},
      );
      keepRead(user, grimoireIds, { secondsLeft });
      return activity;
    },
    user,
  );
}

export { readActivityNow };
