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

/** The reader's potions in a line of text. Only one that helps now has a button. */
function PotionLine({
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
    <ul className="flex flex-wrap items-center gap-x-8 gap-y-1">
      {POTIONS.map(({ kind }) => (
        <li className="flex min-h-target items-center gap-2" key={kind}>
          <PotionArt className="w-6 shrink-0" kind={kind} />
          <span>
            {t(`potions.held.${kind}`)}{" "}
            <strong className="ms-0.5 tabular-nums">{formatCount(potions[kind])}</strong>
          </span>
          {kind === helpful && potions[kind] > 0 && (
            <Button
              aria-label={t("potions.useNamed", { potion: t(`potions.names.${kind}`) })}
              busy={busy}
              onClick={(): void => {
                drink(kind);
              }}
              size="sm"
              variant="link"
            >
              {t("potions.use")}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export { PotionLine };
