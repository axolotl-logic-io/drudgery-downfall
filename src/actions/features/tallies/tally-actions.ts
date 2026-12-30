"use server";

import { z } from "zod";
import {
  type UserAction,
  type UserActionContext,
  userAction,
} from "@/actions/shared/user-action.ts";
import { TASK_ID, type TaskId } from "@/domain/features/passages/task.ts";
import {
  type SavedTallyDay,
  TALLY_AMOUNT,
  type TallyChange,
} from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import { type TallyRefusal, writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { AMOUNT_DECIMAL_PLACES, AMOUNT_WHOLE_DIGITS } from "@/shared/constants/tallies.ts";

const INCREMENT_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  id: TASK_ID,
  amount: TALLY_AMOUNT,
});

const UNDO_REQUEST = INCREMENT_REQUEST.extend({ date: z.iso.date() });

const SET_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  id: TASK_ID,
  date: z.iso.date(),
  total: TALLY_AMOUNT,
});

const MESSAGES = {
  failed: "tallies.saveFailed",
  invalid: "passages.changeProblems.invalid",
} as const;

async function saveTallyDay(
  { t, user, record, refuse }: UserActionContext,
  grimoireId: GrimoireId,
  change: TallyChange & { readonly id: TaskId },
): Promise<ActionResult<SavedTallyDay>> {
  record.at({ taskId: change.id });
  const result = await writeTallyDay(user.id, grimoireId, change);
  if (result.kind === "saved") {
    return result;
  }
  const refusal: TallyRefusal = result.kind;
  const text = t(`tallies.problems.${refusal}`, {
    whole: AMOUNT_WHOLE_DIGITS,
    decimals: AMOUNT_DECIMAL_PLACES,
  });
  return refuse(refusal, text);
}

const incrementTallyAction: UserAction<
  z.infer<typeof INCREMENT_REQUEST>,
  ActionResult<SavedTallyDay>
> = userAction(
  { name: "tally.add", schema: INCREMENT_REQUEST, isCombined: true, ...MESSAGES },
  (context, { grimoireId, ...change }) =>
    saveTallyDay(context, grimoireId, { ...change, kind: "increment" }),
);

const undoIncrementAction: UserAction<
  z.infer<typeof UNDO_REQUEST>,
  ActionResult<SavedTallyDay>
> = userAction(
  { name: "tally.undo-add", schema: UNDO_REQUEST, ...MESSAGES },
  (context, { grimoireId, ...change }) =>
    saveTallyDay(context, grimoireId, { ...change, kind: "undo-increment" }),
);

const setTallyDayAction: UserAction<
  z.infer<typeof SET_REQUEST>,
  ActionResult<SavedTallyDay>
> = userAction(
  { name: "tally.set-day", schema: SET_REQUEST, ...MESSAGES },
  (context, { grimoireId, ...change }) =>
    saveTallyDay(context, grimoireId, { ...change, kind: "set" }),
);

export { incrementTallyAction, setTallyDayAction, undoIncrementAction };
