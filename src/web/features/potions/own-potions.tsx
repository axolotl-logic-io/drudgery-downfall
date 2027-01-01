"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import { potionFor } from "@/rules/features/potions/potions.ts";
import { Button } from "@/web/base/button.tsx";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The potions that the reader carries, which they can use on themselves here. */
function OwnPotions({
  health,
  potions,
}: {
  readonly health: number;
  readonly potions: PotionCounts;
}): JSX.Element {
  const t = useTranslations();
  const { start, busy } = useAction(t("potions.useFailed"));
  const helpful = potionFor(health);
  function drink(potion: PotionKind): void {
    start(() => givePotionAction({ potion }), { notice: t(`potions.used.${potion}`) });
  }
  return (
    <ul className="flex flex-col gap-2">
      {POTIONS.map(({ kind }) => (
        <li className="flex items-center gap-3" key={kind}>
          <PotionArt className="w-9 shrink-0" kind={kind} />
          <p className="min-w-0 flex-1">
            {t(`potions.held.${kind}`)}{" "}
            <strong className="ms-1 tabular-nums">{formatCount(potions[kind])}</strong>
          </p>
          <Button
            aria-label={t("potions.useNamed", { potion: t(`potions.names.${kind}`) })}
            busy={busy}
            disabled={kind !== helpful || potions[kind] === 0}
            onClick={(): void => {
              drink(kind);
            }}
            variant="secondary"
          >
            {t("potions.use")}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export { OwnPotions };
