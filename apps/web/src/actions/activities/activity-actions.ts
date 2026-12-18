"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { saveActivity } from "@/server/writes/activities/activity-writes.ts";
import {
  type ActivityActionResult,
  MAX_ACTIVITY_NAME_LENGTH,
} from "@/shared/contracts/activities.ts";
import { ACTIVITY_ACTIONS_COPY } from "@/shared/presentation/copy/activity-actions.ts";

const FIRST_WEEKDAY = 0;
const LAST_WEEKDAY = 6;
const WEEKDAYS_PER_WEEK = 7;
const MAX_PASSAGES = 100;
const MAX_TASKS = 500;

const REQUEST = z
  .object({
    id: z.guid().optional(),
    name: z.string().trim().min(1).max(MAX_ACTIVITY_NAME_LENGTH),
    start: z.iso.date(),
    end: z.iso.date(),
    days: z
      .array(z.number().int().min(FIRST_WEEKDAY).max(LAST_WEEKDAY))
      .min(1)
      .max(WEEKDAYS_PER_WEEK),
    passageIds: z.array(z.guid()).max(MAX_PASSAGES),
    taskIds: z.array(z.guid()).max(MAX_TASKS),
  })
  .refine((value) => value.start <= value.end, { path: ["end"] })
  .refine(({ passageIds, taskIds }) => passageIds.length + taskIds.length > 0, {
    path: ["passageIds"],
  })
  .refine((value) => new Set(value.days).size === value.days.length, {
    path: ["days"],
  })
  .refine(
    (value) => new Set(value.passageIds).size === value.passageIds.length,
    { path: ["passageIds"] },
  )
  .refine((value) => new Set(value.taskIds).size === value.taskIds.length, {
    path: ["taskIds"],
  });

function activityProblem(
  text: string,
): Extract<ActivityActionResult, { kind: "problem" }> {
  return { kind: "problem", text };
}

async function saveActivityAction(
  request: unknown,
): Promise<ActivityActionResult> {
  const user = await requireUser();
  const parsed = REQUEST.safeParse(request);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    const field = issue?.path[0];
    if (field === "days") {
      return activityProblem(ACTIVITY_ACTIONS_COPY.days);
    }
    if (field === "end") {
      return activityProblem(ACTIVITY_ACTIONS_COPY.dates);
    }
    if (field === "passageIds" && issue?.code === "custom") {
      return activityProblem(ACTIVITY_ACTIONS_COPY.links);
    }
    return activityProblem(ACTIVITY_ACTIONS_COPY.unavailable);
  }
  const { id, ...activity } = parsed.data;
  const saved = await saveActivity(user.id, {
    ...activity,
    ...(id !== undefined && { id }),
  });
  if (!saved) {
    return activityProblem(ACTIVITY_ACTIONS_COPY.unavailable);
  }
  return { kind: "saved" };
}

export { saveActivityAction };
