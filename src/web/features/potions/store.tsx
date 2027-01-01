"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useId, useState } from "react";
import { buyPotionsAction } from "@/actions/features/potions/potion-actions.ts";
import { GOLD_DROP } from "@/data/features/potions/potions.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Card } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { OwnPotions } from "@/web/features/potions/own-potions.tsx";
import { PotionPurchase } from "@/web/features/potions/potion-purchase.tsx";
import { PotionShelf } from "@/web/features/potions/potion-shelf.tsx";
import { useAction } from "@/web/shared/use-action.ts";

const NOTHING: PotionCounts = { healing: 0, resurrection: 0 };

function Store({
  gold,
  health,
  potions,
  skirmishCode,
}: Pick<Activity, "gold" | "health" | "potions"> & {
  /** The skirmish that the reader is fighting in. */
  readonly skirmishCode: SkirmishCode | undefined;
}): JSX.Element {
  const t = useTranslations();
  const satchelId = useId();
  const [counts, setCounts] = useState(NOTHING);
  const { start, busy } = useAction(t("store.buyFailed"));
  function change(kind: PotionKind, count: number): void {
    setCounts((previous) => ({ ...previous, [kind]: count }));
  }
  function buy(): void {
    start(() => buyPotionsAction(counts), {
      onSaved: () => {
        setCounts(NOTHING);
      },
      notice: t("store.bought"),
    });
  }
  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-store">
      <Stack as="section" gap={3}>
        <Heading className="text-primary">{t("store.potions")}</Heading>
        <PotionShelf counts={counts} onChange={change} />
        <p className="text-muted">{t("store.goldChance", { ...GOLD_DROP })}</p>
      </Stack>
      <Stack gap={4}>
        <PotionPurchase busy={busy} counts={counts} gold={gold} onBuy={buy} />
        <Card aria-labelledby={satchelId} className="flex flex-col gap-3 p-4">
          <Heading className="text-primary" id={satchelId}>
            {t("store.satchel")}
          </Heading>
          <OwnPotions health={health} potions={potions} />
          {skirmishCode !== undefined && (
            <Link href={skirmishPath(skirmishCode)} {...buttonAppearance({ variant: "secondary" })}>
              <Icon name="people" />
              {t("store.useInSkirmish")}
            </Link>
          )}
        </Card>
      </Stack>
    </div>
  );
}

export { Store };
