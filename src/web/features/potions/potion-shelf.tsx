import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import { POTIONS_PER_PURCHASE } from "@/shared/constants/potions.ts";
import { Button } from "@/web/base/button.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

function CountStepper({
  kind,
  count,
  onChange,
}: {
  readonly kind: PotionKind;
  readonly count: number;
  readonly onChange: (count: number) => void;
}): JSX.Element {
  const t = useTranslations();
  const potions: string = t(`potions.held.${kind}`);
  return (
    <div className="flex items-center">
      <Button
        disabled={count === 0}
        icon="minus"
        label={t("store.fewer", { potions })}
        onClick={(): void => {
          onChange(count - 1);
        }}
        variant="icon"
      />
      <output
        aria-label={t("store.count", { potions })}
        className="w-10 text-center font-semibold tabular-nums"
      >
        {formatCount(count)}
      </output>
      <Button
        disabled={count === POTIONS_PER_PURCHASE}
        icon="plus"
        label={t("store.more", { potions })}
        onClick={(): void => {
          onChange(count + 1);
        }}
        variant="icon"
      />
    </div>
  );
}

function PotionShelf({
  counts,
  onChange,
}: {
  readonly counts: PotionCounts;
  readonly onChange: (kind: PotionKind, count: number) => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <ul className="border-t border-line-soft">
      {POTIONS.map(({ kind, price, restores }) => (
        <li
          className="flex items-center gap-x-4 border-b border-line-soft py-4 max-sm:items-start"
          key={kind}
        >
          <PotionArt className="w-16 shrink-0" kind={kind} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1 basis-60">
              <Heading as="h3" className="text-primary" size="subsection">
                {t(`potions.names.${kind}`)}
              </Heading>
              <p>{t(`store.offers.${kind}`, { health: restores })}</p>
            </div>
            <p className="font-semibold text-experience tabular-nums">
              {t("potions.gold", { gold: price })}
            </p>
            <CountStepper
              count={counts[kind]}
              kind={kind}
              onChange={(count): void => {
                onChange(kind, count);
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export { PotionShelf };
