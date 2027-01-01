"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import { GOLD_DROP } from "@/data/features/potions/potions.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import { Card } from "@/web/base/card.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { HealthRow } from "@/web/features/health/health-row.tsx";
import { VitalRows } from "@/web/features/health/vital-rows.tsx";
import { OwnPotions } from "@/web/features/potions/own-potions.tsx";
import { PotionShelf } from "@/web/features/potions/potion-shelf.tsx";

function Store({
  gold,
  health,
  potions,
}: Pick<Activity, "gold" | "health" | "potions">): JSX.Element {
  const t = useTranslations();
  const satchelId = useId();
  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-store">
      <Stack as="section" gap={3}>
        <Heading className="text-primary">{t("store.potions")}</Heading>
        <PotionShelf gold={gold} />
        <p className="text-muted">{t("store.goldChance", { ...GOLD_DROP })}</p>
      </Stack>
      <Card aria-labelledby={satchelId} className="flex flex-col gap-3 p-4">
        <Heading className="text-primary" id={satchelId}>
          {t("store.satchel")}
        </Heading>
        <VitalRows>
          <HealthRow health={health} />
        </VitalRows>
        <OwnPotions health={health} potions={potions} />
      </Card>
    </div>
  );
}

export { Store };
