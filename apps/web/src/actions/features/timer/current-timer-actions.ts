"use server";

import { z } from "zod";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import { DURATIONS } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";

const START = z.object({
  account: USER_ID,
  durations: DURATIONS,
  global: z.boolean(),
});

async function startCurrentTimerAction(
  request: unknown,
): Promise<CurrentTimer | undefined> {
  const input = START.safeParse(request).data;
  const user = await currentUser();
  if (input === undefined || user?.id !== input.account) {
    return undefined;
  }
  return await startCurrentTimer(user.id, input.durations, input.global);
}

export { startCurrentTimerAction };
