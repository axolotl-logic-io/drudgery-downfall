import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { Icon } from "@/web/base/icon.tsx";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { VitalLabel, VitalValue } from "@/web/features/health/vital-rows.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The reader's health, as a row of `VitalRows`. */
function HealthRow({ health }: { readonly health: number }): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <VitalLabel>
        <Icon name="heart" tone="health" />
        {t("health.health")}
      </VitalLabel>
      <HealthMeter aria-label={t("health.health")} max={MAX_HEALTH} min={0} value={health} />
      <VitalValue>
        <strong className="text-health">{formatCount(health)}</strong>{" "}
        <span className="text-muted">{t("health.outOf", { max: MAX_HEALTH })}</span>
      </VitalValue>
    </>
  );
}

export { HealthRow };
