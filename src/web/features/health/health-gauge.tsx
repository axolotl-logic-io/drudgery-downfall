import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { Gauge } from "@/web/features/health/gauge.tsx";
import { HeartMeter } from "@/web/features/health/heart-meter.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The reader's health, as a heart that empties. */
function HealthGauge({ health }: { readonly health: number }): JSX.Element {
  const t = useTranslations();
  return (
    <Gauge
      amount={formatCount(health)}
      label={t("health.health")}
      shape={<HeartMeter health={health} name={t("health.health")} />}
      total={t("health.outOf", { max: MAX_HEALTH })}
    />
  );
}

export { HealthGauge };
