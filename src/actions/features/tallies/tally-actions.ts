"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "@/constants/features/tallies/tallies.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { TALLY_AMOUNT } from "@/domain/features/tallies/tally.ts";
import type {
  ActionProblem,
  ActionResult,
} from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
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

function invalid(t: Translate): ActionProblem {
  return { kind: "problem", text: t("passages.changeProblems.invalid") };
}

function answer(
  t: Translate,
  write: (user: UserId) => Promise<TallyResult>,
): Promise<ActionResult> {
  return refuseAppError(
    async (): Promise<ActionResult> => {
      const { id: user } = await requireUser();
      const result = await write(user);
      if (result === "saved") {
        return { kind: "saved" };
      }
      return {
        kind: "problem",
        text: t(`tallies.problems.${result}`, {
          whole: AMOUNT_WHOLE_DIGITS,
          decimals: AMOUNT_DECIMAL_PLACES,
        }),
      };
    },
    (text) => ({ kind: "problem", text }),
    t("tallies.saveFailed"),
  );
}

async function incrementTallyAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const change = INCREMENT_REQUEST.safeParse(request).data;
  if (change === undefined) {
    return invalid(t);
  }
  return await answer(t, (user) =>
    writeTallyDay(user, change.grimoireId, { ...change, kind: "increment" }),
  );
}

async function setTallyDayAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const change = SET_REQUEST.safeParse(request).data;
  if (change === undefined) {
    return invalid(t);
  }
  return await answer(t, (user) =>
    writeTallyDay(user, change.grimoireId, { ...change, kind: "set" }),
  );
}

export { incrementTallyAction, setTallyDayAction };
