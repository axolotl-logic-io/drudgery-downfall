"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  recordRefusedInput,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import { TASK_ID, type TaskId } from "@/domain/features/passages/task.ts";
import {
  type SavedTallyDay,
  TALLY_AMOUNT,
} from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import {
  type TallyRefusal,
  type TallyResult,
  writeTallyDay,
} from "@/server/features/tallies/tally-writes.ts";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "@/shared/constants/tallies.ts";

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

async function tallyWrite<Input extends { readonly id: TaskId }>(
  action: "tally.add" | "tally.undo-add" | "tally.set-day",
  schema: z.ZodType<Input>,
  request: unknown,
  write: (user: UserId, input: Input) => Promise<TallyResult>,
): Promise<ActionResult<SavedTallyDay>> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        action,
        async (record): Promise<ActionResult<SavedTallyDay>> => {
          record.at(requestedPlace(request));
          if (action === "tally.add") {
            record.combine();
          }
          const input = schema.safeParse(request);
          if (!input.success) {
            recordRefusedInput(record, "invalid-input");
            return {
              kind: "problem",
              text: t("passages.changeProblems.invalid"),
            };
          }
          record.at({ taskId: input.data.id });
          const { id: user } = await requireUser();
          record.by(user);
          const result = await write(user, input.data);
          if (typeof result === "string") {
            const refusal: TallyRefusal = result;
            record.refused(refusal);
            return {
              kind: "problem",
              text: t(`tallies.problems.${refusal}`, {
                whole: AMOUNT_WHOLE_DIGITS,
                decimals: AMOUNT_DECIMAL_PLACES,
              }),
            };
          }
          return result;
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("tallies.saveFailed"),
  );
}

async function incrementTallyAction(
  request: unknown,
): Promise<ActionResult<SavedTallyDay>> {
  return await tallyWrite(
    "tally.add",
    INCREMENT_REQUEST,
    request,
    (user, change) =>
      writeTallyDay(user, change.grimoireId, { ...change, kind: "increment" }),
  );
}

async function undoIncrementAction(
  request: unknown,
): Promise<ActionResult<SavedTallyDay>> {
  return await tallyWrite(
    "tally.undo-add",
    UNDO_REQUEST,
    request,
    (user, change) =>
      writeTallyDay(user, change.grimoireId, {
        ...change,
        kind: "undo-increment",
      }),
  );
}

async function setTallyDayAction(
  request: unknown,
): Promise<ActionResult<SavedTallyDay>> {
  return await tallyWrite(
    "tally.set-day",
    SET_REQUEST,
    request,
    (user, change) =>
      writeTallyDay(user, change.grimoireId, { ...change, kind: "set" }),
  );
}

export { incrementTallyAction, setTallyDayAction, undoIncrementAction };
