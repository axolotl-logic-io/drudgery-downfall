// A user's activity and experience, from the same replay Home reads.
import type { Experience } from "@/domain/experience/experience.ts";
import type { Activity } from "@/domain/health/health.ts";
import type { UserId } from "@/domain/ids.ts";
import { replayFrom } from "@/server/db/features/health/activity-replay.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";

// The activity at the instant now.
async function readActivity(user: UserId, now: Date): Promise<Activity> {
  const { activity } = await replayFrom(getDb(), user, {
    clock: databaseInstant(now),
  });
  return activity;
}

async function readExperience(user: UserId): Promise<Experience> {
  const { experience } = await readActivityNow(user);
  return experience;
}

export { readActivity, readExperience };
