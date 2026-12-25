import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { CircleProgress } from "@/components/features/experience/circle-progress.tsx";
import { HealthMeter } from "@/components/features/health/health-meter.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/components/features/health/vital-rows.tsx";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { Experience } from "@/domain/features/experience/experience.ts";
import { formatCount } from "@/util/shared/count.ts";

function Vitals({
  health,
  experience,
}: {
  readonly health: number;
  readonly experience: Experience;
}): JSX.Element {
  const t = useTranslations();
  return (
    <VitalRows>
      <VitalLabel>
        <Icon name="heart" tone="health" />
        {t("health.health")}
      </VitalLabel>
      <HealthMeter
        aria-label={t("health.health")}
        max={MAX_HEALTH}
        min={0}
        value={health}
      />
      <VitalValue>
        <strong className="text-health">{formatCount(health)}</strong>{" "}
        <span className="text-muted">
          {t("health.outOf", { max: MAX_HEALTH })}
        </span>
      </VitalValue>
      <VitalLabel>
        <Icon name="sparkle" tone="experience" />
        {t("health.circle", { circle: experience.circle })}
      </VitalLabel>
      <CircleProgress experience={experience} />
      <VitalValue>
        <strong className="text-experience">
          {formatCount(experience.experience)}
        </strong>{" "}
        <span className="text-muted">{t("health.experienceUnit")}</span>
      </VitalValue>
    </VitalRows>
  );
}

export { Vitals };
