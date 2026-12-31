import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayEach, replayFrom } from "@/server/features/health/activity-replay.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepRead, keepSharedRead } from "@/server/shared/db/read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

async function readActivityNow(user: UserId): Promise<Activity> {
  "use cache";
  return await withAppErrors(
    "readActivityNow",
    async () => {
      const { activity, grimoireIds, secondsLeft } = await replayFrom(getDb(), user, {});
      keepRead(user, grimoireIds, { secondsLeft });
      return activity;
    },
    user,
  );
}

/** Reads several people's activity together, for a page that shows them all. */
async function readActivitiesNow(
  people: readonly UserId[],
): Promise<ReadonlyMap<UserId, Activity>> {
  "use cache";
  return await withAppErrors("readActivitiesNow", async () => {
    const replays = await replayEach(getDb(), people);
    const reads = [...replays.values()];
    keepSharedRead(
      people,
      reads.flatMap(({ grimoireIds }) => grimoireIds),
      Math.min(...reads.map(({ secondsLeft }) => secondsLeft)),
    );
    return new Map([...replays].map(([user, { activity }]) => [user, activity]));
  });
}

export { readActivitiesNow, readActivityNow };
