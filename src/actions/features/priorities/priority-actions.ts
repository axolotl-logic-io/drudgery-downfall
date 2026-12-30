"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { RATED_PAIR, type RatedPair } from "@/domain/features/priorities/priority-pair.ts";
import { ratePair, savePrioritizeSetting } from "@/server/features/priorities/priority-writes.ts";

const ratePairAction: UserAction<RatedPair> = userAction(
  { name: "priority.rate-pair", schema: RATED_PAIR, failed: "priorities.failed" },
  async ({ t, user, refuse }, pair) => {
    if (!user.isPrioritizeOn) {
      return refuse("unavailable", t("priorities.failed"));
    }
    if ((await ratePair(user.id, pair)).kind === "missing") {
      return refuse("missing", t("priorities.unavailable"));
    }
    return { kind: "saved" };
  },
);

const setPrioritizeAction: UserAction<boolean> = userAction(
  {
    name: "account.change-prioritize",
    schema: z.boolean(),
    failed: "priorities.switchFailed",
  },
  async ({ user }, isOn) => {
    await savePrioritizeSetting(user.id, isOn);
    return { kind: "saved" };
  },
);

export { ratePairAction, setPrioritizeAction };
