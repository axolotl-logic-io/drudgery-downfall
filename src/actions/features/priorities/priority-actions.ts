"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import { RATED_PAIR } from "@/domain/features/priorities/priority-pair.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import {
  ratePair,
  savePrioritizeSetting,
} from "@/server/features/priorities/priority-writes.ts";

const IS_ON = z.boolean();

async function ratePairAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const pair = RATED_PAIR.safeParse(request).data;
  if (pair === undefined) {
    return await refuseInput("priority.rate-pair", t("priorities.failed"));
  }
  return await refuseAppError(
    () =>
      recordAction(
        "priority.rate-pair",
        async (record): Promise<ActionResult> => {
          const user = await requireUser();
          record.by(user.id);
          if (!user.isPrioritizeOn) {
            record.refused("unavailable");
            return { kind: "problem", text: t("priorities.failed") };
          }
          if ((await ratePair(user.id, pair)) === "missing") {
            record.refused("missing");
            return { kind: "problem", text: t("priorities.unavailable") };
          }
          return { kind: "saved" };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("priorities.failed"),
  );
}

async function setPrioritizeAction(isOn: boolean): Promise<ActionResult> {
  const t = await getTranslations();
  const choice = IS_ON.safeParse(isOn);
  if (!choice.success) {
    return await refuseInput(
      "account.change-prioritize",
      t("priorities.switchFailed"),
    );
  }
  return await refuseAppError(
    () =>
      recordAction(
        "account.change-prioritize",
        async (record): Promise<ActionResult> => {
          const user = await requireUser();
          record.by(user.id);
          await savePrioritizeSetting(user.id, choice.data);
          return { kind: "saved" };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("priorities.switchFailed"),
  );
}

export { ratePairAction, setPrioritizeAction };
