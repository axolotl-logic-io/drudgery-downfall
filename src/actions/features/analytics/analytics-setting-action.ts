"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { saveIsAnalyticsOn } from "@/server/features/analytics/analytics-setting-writes.ts";

const IS_ON = z.boolean();

// This isn't recorded as an action, because someone who turns recording off
// shouldn't add a record by doing so. The switch has its own text for a
// problem, which says that nothing changed.
async function setAnalyticsAction(isOn: boolean): Promise<ActionResult> {
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const choice = IS_ON.safeParse(isOn);
      if (!choice.success) {
        return { kind: "problem" };
      }
      await saveIsAnalyticsOn(user.id, choice.data);
      return { kind: "saved" };
    },
    (): ActionResult => ({ kind: "problem" }),
    "",
  );
}

export { setAnalyticsAction };
