"use server";

import { requireUser } from "@/server/auth/current-user.ts";
import { readActivityChoices } from "@/server/reads/activities/activity-reads.ts";
import type { ActivityChoice } from "@/shared/contracts/activities.ts";

// The task passages and tasks the user can link to an activity, which the
// activity dialog reads when it opens.
async function readActivityChoicesAction(): Promise<readonly ActivityChoice[]> {
  const user = await requireUser();
  return await readActivityChoices(user.id);
}

export { readActivityChoicesAction };
