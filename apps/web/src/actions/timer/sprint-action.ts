"use server";

import { z } from "zod";
import { currentUser } from "@/server/auth/current-user.ts";
import { readCurrentTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { readSprintWords } from "@/server/reads/timer/sprint-word-store.ts";
import { systemNow } from "@/shared/domain/clock.ts";
import { GRIMOIRE_ID, USER_ID } from "@/shared/domain/ids.ts";
import type { SprintWords } from "@/shared/domain/timer/sprints.ts";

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
