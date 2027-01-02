import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { buyPotionAction } from "@/actions/features/potions/potion-actions.ts";
import { POTIONS } from "@/data/features/potions/potions.ts";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { StoreOffer } from "@/web/features/potions/store-offer.tsx";

function PotionShelf({ gold }: { readonly gold: number }): JSX.Element {
  const t = useTranslations();
  return (
    <ul className="border-t border-line-soft">
      {POTIONS.map(({ kind, price, restores }) => (
        <StoreOffer
          art={<PotionArt className="w-16 shrink-0" kind={kind} />}
          buyLabel={t("store.buyNamed", { potion: t(`potions.names.${kind}`) })}
          failed={t("store.buyFailed")}
          gold={gold}
          key={kind}
          name={t(`potions.names.${kind}`)}
          onBuy={(start): void => {
            start(() => buyPotionAction({ potion: kind }), { notice: t(`store.bought.${kind}`) });
          }}
          price={price}
          text={<p>{t(`store.offers.${kind}`, { health: restores })}</p>}
        />
      ))}
    </ul>
  );
}

export { PotionShelf };
