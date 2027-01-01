import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import { buyPotionAction } from "@/actions/features/potions/potion-actions.ts";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { Potion } from "@/domain/features/potions/potions.ts";
import { Button } from "@/web/base/button.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { useAction } from "@/web/shared/use-action.ts";

function PotionOffer({
  potion: { kind, price, restores },
  gold,
}: {
  readonly potion: Potion;
  readonly gold: number;
}): JSX.Element {
  const t = useTranslations();
  const reasonId = useId();
  const { start, busy } = useAction(t("store.buyFailed"));
  const isTooExpensive = price > gold;
  function buy(): void {
    start(() => buyPotionAction({ potion: kind }), { notice: t(`store.bought.${kind}`) });
  }
  return (
    <li className="flex items-center gap-x-4 border-b border-line-soft py-4 max-sm:items-start">
      <PotionArt className="w-16 shrink-0" kind={kind} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <Heading as="h3" className="text-primary" size="subsection">
            {t(`potions.names.${kind}`)}
          </Heading>
          <p>{t(`store.offers.${kind}`, { health: restores })}</p>
          {isTooExpensive && (
            <p className="text-sm text-muted" id={reasonId}>
              {t("store.tooExpensive")}
            </p>
          )}
        </div>
        <p className="font-semibold text-experience tabular-nums">
          {t("potions.gold", { gold: price })}
        </p>
        <Button
          aria-describedby={isTooExpensive ? reasonId : undefined}
          aria-label={t("store.buyNamed", { potion: t(`potions.names.${kind}`) })}
          busy={busy}
          disabled={isTooExpensive}
          onClick={buy}
        >
          {t("store.buy")}
        </Button>
      </div>
    </li>
  );
}

function PotionShelf({ gold }: { readonly gold: number }): JSX.Element {
  return (
    <ul className="border-t border-line-soft">
      {POTIONS.map((potion) => (
        <PotionOffer gold={gold} key={potion.kind} potion={potion} />
      ))}
    </ul>
  );
}

export { PotionShelf };
