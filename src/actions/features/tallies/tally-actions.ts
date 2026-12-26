"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  recordRefusedInput,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "@/constants/features/tallies/tallies.ts";
import { TASK_ID, type TaskId } from "@/domain/features/passages/task.ts";
import { TALLY_AMOUNT } from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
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

async function tallyWrite<Input extends { readonly id: TaskId }>(
  action: "tally.add" | "tally.set-day",
  schema: z.ZodType<Input>,
  request: unknown,
  write: (user: UserId, input: Input) => Promise<TallyResult>,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(action, async (record): Promise<ActionResult> => {
        record.at(requestedPlace(request));
        if (action === "tally.add") {
          record.combine();
        }
        const input = schema.safeParse(request);
        if (!input.success) {
          await recordRefusedInput(record, "invalid-input");
          return {
            kind: "problem",
            text: t("passages.changeProblems.invalid"),
          };
        }
        record.at({ taskId: input.data.id });
        const { id: user } = await requireUser();
        record.by(user);
        const result = await write(user, input.data);
        if (result === "saved") {
          return { kind: "saved" };
        }
        record.refused(result);
        return {
          kind: "problem",
          text: t(`tallies.problems.${result}`, {
            whole: AMOUNT_WHOLE_DIGITS,
            decimals: AMOUNT_DECIMAL_PLACES,
          }),
        };
      }),
    (text) => ({ kind: "problem", text }),
    t("tallies.saveFailed"),
  );
}

async function incrementTallyAction(request: unknown): Promise<ActionResult> {
  return await tallyWrite(
    "tally.add",
    INCREMENT_REQUEST,
    request,
    (user, change) =>
      writeTallyDay(user, change.grimoireId, { ...change, kind: "increment" }),
  );
}

async function setTallyDayAction(request: unknown): Promise<ActionResult> {
  return await tallyWrite(
    "tally.set-day",
    SET_REQUEST,
    request,
    (user, change) =>
      writeTallyDay(user, change.grimoireId, { ...change, kind: "set" }),
  );
}

export { incrementTallyAction, setTallyDayAction };
