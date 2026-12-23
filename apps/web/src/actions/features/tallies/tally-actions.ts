"use server";

import { z } from "zod";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { GrimoireActionResult } from "@/domain/features/grimoires/grimoire-action.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { TALLY_AMOUNT } from "@/domain/features/tallies/tally.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  incrementTally,
  setTallyDay,
  type TallyResult,
} from "@/server/features/tallies/tally-writes.ts";

const INCREMENT_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  id: TASK_ID,
  amount: TALLY_AMOUNT,
});

const SET_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  id: TASK_ID,
  date: z.iso.date(),
  total: TALLY_AMOUNT,
});

function answer(result: TallyResult): GrimoireActionResult {
  if (result === "saved") {
    return { kind: "saved" };
  }
  return { kind: "problem", text: TALLIES_COPY.problems[result] };
}

const INVALID: GrimoireActionResult = {
  kind: "problem",
  text: TALLIES_COPY.problems["invalid-amount"],
};

// Adds an amount to a tally's total on its quest's today.
async function incrementTallyAction(
  request: unknown,
): Promise<GrimoireActionResult> {
  const user = await requireUser();
  const change = INCREMENT_REQUEST.safeParse(request).data;
  if (change === undefined) {
    return INVALID;
  }
  const result = await incrementTally(user.id, change.questId, change);
  return answer(result);
}

// Sets a tally's total on one of its last seven days.
async function setTallyDayAction(
  request: unknown,
): Promise<GrimoireActionResult> {
  const user = await requireUser();
  const change = SET_REQUEST.safeParse(request).data;
  if (change === undefined) {
    return INVALID;
  }
  const result = await setTallyDay(user.id, change.questId, change);
  return answer(result);
}

export { incrementTallyAction, setTallyDayAction };
