import { useTranslations } from "next-intl";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import type { PotionKind } from "@/domain/features/potions/potions.ts";
import { useAction } from "@/web/shared/use-action.ts";

interface PotionDrink {
  readonly busy: boolean;
  readonly drink: (potion: PotionKind) => void;
}

/** Lets the reader use a potion on themselves. */
function usePotionDrink(): PotionDrink {
  const t = useTranslations();
  const { start, busy } = useAction(t("potions.useFailed"));
  function drink(potion: PotionKind): void {
    start(() => givePotionAction({ potion }), { notice: t(`potions.used.${potion}`) });
  }
  return { busy, drink };
}

export { usePotionDrink };
