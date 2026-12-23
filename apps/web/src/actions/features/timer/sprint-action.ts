"use server";

import { z } from "zod";
import type { SprintWords } from "@/domain/features/timer/sprints.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { readSprintWords } from "@/server/features/timer/sprint-word-reads.ts";
import { systemNow } from "@/util/shared/clock.ts";

const REQUEST = z.object({
  account: USER_ID,
  grimoireId: GRIMOIRE_ID.optional(),
});

// Only reads. A read that fails throws, and the browser keeps showing the
// words it has.
async function readSprintWordsAction(
  request: unknown,
): Promise<SprintWords | undefined> {
  const user = await currentUser();
  const input = REQUEST.safeParse(request).data;
  if (input === undefined || user?.id !== input.account) {
    return undefined;
  }
  const { history } = await readCurrentTimer(user.id);
  return readSprintWords(user, input.grimoireId, history, systemNow());
}

export { readSprintWordsAction };
