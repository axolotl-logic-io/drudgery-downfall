"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { TALLY_AMOUNT } from "@/domain/features/tallies/tally.ts";
import type {
  ActionProblem,
  ActionResult,
} from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  type TallyResult,
  writeTallyDay,
} from "@/server/features/tallies/tally-writes.ts";

const INCREMENT_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  id: TASK_ID,
  amount: TALLY_AMOUNT,
});

const SET_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  id: TASK_ID,
  date: z.iso.date(),
  total: TALLY_AMOUNT,
});

const INVALID: ActionProblem = {
  kind: "problem",
  text: PASSAGES_COPY.invalidChange,
};

function answer(
  write: (user: UserId) => Promise<TallyResult>,
): Promise<ActionResult> {
  return refuseAppError(
    async (): Promise<ActionResult> => {
      const { id: user } = await requireUser();
      const result = await write(user);
      if (result === "saved") {
        return { kind: "saved" };
      }
      return { kind: "problem", text: TALLIES_COPY.problems[result] };
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.saveFailed,
  );
}

// Adds an amount to a tally's total on its grimoire's today.
async function incrementTallyAction(request: unknown): Promise<ActionResult> {
  const change = INCREMENT_REQUEST.safeParse(request).data;
  if (change === undefined) {
    return INVALID;
  }
  return await answer((user) =>
    writeTallyDay(user, change.grimoireId, { ...change, kind: "increment" }),
  );
}

// Sets a tally's total on one of its last seven days.
async function setTallyDayAction(request: unknown): Promise<ActionResult> {
  const change = SET_REQUEST.safeParse(request).data;
  if (change === undefined) {
    return INVALID;
  }
  return await answer((user) =>
    writeTallyDay(user, change.grimoireId, { ...change, kind: "set" }),
  );
}

export { incrementTallyAction, setTallyDayAction };
