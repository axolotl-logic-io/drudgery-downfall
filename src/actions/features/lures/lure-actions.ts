"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import { buyLure } from "@/server/features/lures/lure-writes.ts";

const PURCHASE = z.strictObject({ monster: MONSTER_ID });

const buyLureAction: UserAction<z.infer<typeof PURCHASE>> = userAction(
  { name: "lure.buy", schema: PURCHASE, failed: "store.buyLureFailed" },
  async ({ t, user, refuse }, { monster }) => {
    if ((await buyLure(user.id, monster)).kind === "too-expensive") {
      return refuse("unavailable", t("store.tooExpensive"));
    }
    return { kind: "saved" };
  },
);

export { buyLureAction };
