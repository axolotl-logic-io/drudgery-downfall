"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { POTION_KIND } from "@/domain/features/potions/potions.ts";
import { FIGHTER_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { buyPotion, givePotion } from "@/server/features/potions/potion-writes.ts";

const PURCHASE = z.strictObject({ potion: POTION_KIND });

const USE = z.strictObject({ potion: POTION_KIND, fighter: FIGHTER_ID.optional() });

const buyPotionAction: UserAction<z.infer<typeof PURCHASE>> = userAction(
  { name: "potion.buy", schema: PURCHASE, failed: "store.buyFailed" },
  async ({ t, user, refuse }, { potion }) => {
    if ((await buyPotion(user.id, potion)).kind === "too-expensive") {
      return refuse("unavailable", t("store.tooExpensive"));
    }
    return { kind: "saved" };
  },
);

const givePotionAction: UserAction<z.infer<typeof USE>> = userAction(
  { name: "potion.use", schema: USE, failed: "potions.useFailed" },
  async ({ t, user, refuse }, use) => {
    const { kind } = await givePotion(user.id, use);
    if (kind !== "saved") {
      return refuse("unavailable", t(`potions.refused.${kind}`));
    }
    return { kind };
  },
);

export { buyPotionAction, givePotionAction };
