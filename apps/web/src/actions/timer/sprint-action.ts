"use server";

import { z } from "zod";
import { currentUser } from "@/auth/current-user.ts";
import { systemNow } from "@/clock.ts";
import { readSprintWords } from "@/essays/sprint-word-store.ts";
import { GRIMOIRE_ID, USER_ID } from "@/ids.ts";
import { readCurrentTimer } from "@/timer/current-timer-reads.ts";
import type { SprintWords } from "@/timer/sprints.ts";

const REQUEST = z.object({
  account: USER_ID,
  questId: GRIMOIRE_ID.optional(),
});

async function readSprintWordsAction(
  request: unknown,
): Promise<SprintWords | undefined> {
  const input = REQUEST.safeParse(request).data;
  const user = await currentUser();
  if (input === undefined || user?.id !== input.account) {
    return undefined;
  }
  const { history } = await readCurrentTimer(user.id);
  return readSprintWords(user.id, input.questId, history, systemNow());
}

export { readSprintWordsAction };
