"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import { potionFor } from "@/rules/features/potions/potions.ts";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { VitalLabel, VitalRows, VitalValue } from "@/web/features/health/vital-rows.tsx";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The reader's health and the potions that they carry, which they can use here. */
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
    <Stack gap={3}>
      <VitalRows>
        <VitalLabel>
          <Icon name="heart" tone="health" />
          {t("health.health")}
        </VitalLabel>
        <HealthMeter aria-label={t("health.health")} max={MAX_HEALTH} min={0} value={health} />
        <VitalValue>
          <strong className="text-health">{formatCount(health)}</strong>{" "}
          <span className="text-muted">{t("health.outOf", { max: MAX_HEALTH })}</span>
        </VitalValue>
      </VitalRows>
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
    </Stack>
  );
}

export { OwnPotions };
