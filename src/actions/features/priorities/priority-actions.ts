"use server";

import { getTranslations } from "next-intl/server";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import { RATED_PAIR } from "@/domain/features/priorities/priority-pair.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { ratePair } from "@/server/features/priorities/priority-writes.ts";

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

export { ratePairAction };
