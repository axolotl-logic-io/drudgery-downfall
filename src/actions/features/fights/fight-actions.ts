"use server";

import { z } from "zod";
import { requestedAction } from "@/actions/shared/requested-action.ts";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";

const CHANGE = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("start"),
    monster: MONSTER_ID,
  }),
  z.strictObject({
    kind: z.enum(["flee", "undo-flee"]),
    fight: FIGHT_ID,
  }),
]);

const FIGHT_ACTIONS = {
  start: "fight.start",
  flee: "fight.flee",
  "undo-flee": "fight.undo-flee",
} as const;

const changeFightAction: UserAction<z.infer<typeof CHANGE>> = userAction(
  {
    name: (request: unknown): ActionName =>
      requestedAction({ change: request }, FIGHT_ACTIONS, "fight.start"),
    schema: CHANGE,
    failed: "fights.unavailable",
  },
  async ({ t, user, refuse }, change) => {
    if ((await changeFight(user.id, change)).kind === "unavailable") {
      return refuse("unavailable", t("fights.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { changeFightAction };
