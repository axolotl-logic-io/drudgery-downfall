"use server";

import { z } from "zod";
import { currentUser } from "@/server/auth/current-user.ts";
import { startCurrentTimer } from "@/server/writes/timer/current-timer-store.ts";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { CurrentTimer } from "@/shared/domain/timer/current-timer.ts";
import { parseTimerDurations } from "@/shared/domain/timer/schedule.ts";

const START = z.object({
  account: USER_ID,
  durations: z.unknown(),
  global: z.boolean(),
});

async function startCurrentTimerAction(
  request: unknown,
): Promise<CurrentTimer | undefined> {
  const input = START.safeParse(request).data;
  const durations = parseTimerDurations(input?.durations);
  const user = await currentUser();
  if (
    input === undefined ||
    durations === undefined ||
    user?.id !== input.account
  ) {
    return undefined;
  }
  return await startCurrentTimer(user.id, durations, input.global);
}

export { startCurrentTimerAction };
