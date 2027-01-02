import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { PotionCounts } from "@/domain/features/potions/potions.ts";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

/** How many of each potion the reader has, on one line. */
function HeldPotions({ potions }: { readonly potions: PotionCounts }): JSX.Element {
  const t = useTranslations();
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1">
      {POTIONS.map(({ kind }) => (
        <li className="flex min-h-8 items-center gap-1.5" key={kind}>
          <PotionArt className="w-6 shrink-0" kind={kind} />
          <span className="sr-only">{t(`potions.held.${kind}`)}</span>
          <span aria-hidden="true">{t(`potions.short.${kind}`)}</span>
          <strong className="tabular-nums">{formatCount(potions[kind])}</strong>
        </li>
      ))}
    </ul>
  );
}

export { HeldPotions };
