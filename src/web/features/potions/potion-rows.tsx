"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { PotionCounts } from "@/domain/features/potions/potions.ts";
import { potionFor } from "@/rules/features/potions/potions.ts";
import { Button } from "@/web/base/button.tsx";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { usePotionDrink } from "@/web/features/potions/use-potion-drink.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The reader's potions on Home. Only one that helps now has a button. */
function PotionRows({
  health,
  potions,
}: {
  readonly health: number;
  readonly potions: PotionCounts;
}): JSX.Element {
  const t = useTranslations();
  const { busy, drink } = usePotionDrink();
  const helpful = potionFor(health);
  return (
    <ul className="flex flex-wrap justify-between gap-x-2 border-y border-line-row py-1 @home-columns:flex-col @home-columns:py-2">
      {POTIONS.map(({ kind }) => (
        <li className="flex min-h-13 min-w-0 items-center gap-1.5 @home-columns:gap-3" key={kind}>
          <PotionArt className="w-6 shrink-0 @home-columns:w-8" kind={kind} />
          <span className="min-w-0 flex-1 leading-tight wrap-anywhere">
            <span className="@max-home-week:sr-only">{t(`potions.held.${kind}`)}</span>
            <span aria-hidden="true" className="@home-week:hidden">
              {t(`potions.short.${kind}`)}
            </span>
          </span>
          <strong className="tabular-nums">{formatCount(potions[kind])}</strong>
          {kind === helpful && potions[kind] > 0 && (
            <Button
              aria-label={t("potions.useNamed", { potion: t(`potions.names.${kind}`) })}
              busy={busy}
              className="px-2 text-sm @home-columns:px-3"
              onClick={(): void => {
                drink(kind);
              }}
              variant="secondary"
            >
              {t("potions.use")}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export { PotionRows };
