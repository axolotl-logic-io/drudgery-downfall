// A user's activity and experience, from the same replay Home reads.
import type { Experience } from "@/domain/experience/experience.ts";
import type { Activity } from "@/domain/health/health.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  readActivityNow,
  replayFrom,
} from "@/server/db/features/health/health-reads.ts";
import { inTransaction } from "@/server/db/shared/client.ts";

// The activity at the instant now.
async function readActivity(user: UserId, now: Date): Promise<Activity> {
  const { activity } = await inTransaction((tx) => replayFrom(tx, user, now));
  return activity;
}

async function readExperience(user: UserId): Promise<Experience> {
  const { experience } = await readActivityNow(user);
  return experience;
}

export { readActivity, readExperience };
