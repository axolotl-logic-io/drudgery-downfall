import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { CircleProgress } from "@/components/features/experience/experience-card.tsx";
import { HealthMeter } from "@/components/features/health/health-meter.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/components/features/health/vital-rows.tsx";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { formatCount } from "@/copy/shared/count.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { Experience } from "@/domain/features/experience/experience.ts";

// The user's health and experience as two bars with labels and values.
function Vitals({
  health,
  experience,
}: {
  readonly health: number;
  readonly experience: Experience;
}): JSX.Element {
  return (
    <VitalRows>
      <VitalLabel>
        <Icon name="heart" tone="health" />
        {HEALTH_COPY.health}
      </VitalLabel>
      <HealthMeter
        aria-label={HEALTH_COPY.health}
        max={MAX_HEALTH}
        min={0}
        value={health}
      />
      <VitalValue>
        <strong className="text-health">{formatCount(health)}</strong>{" "}
        <span className="text-muted">{HEALTH_COPY.outOf}</span>
      </VitalValue>
      <VitalLabel>
        <Icon name="sparkle" tone="experience" />
        {HEALTH_COPY.circle(experience.circle)}
      </VitalLabel>
      <CircleProgress experience={experience} compact={true} />
      <VitalValue>
        <strong className="text-experience">
          {formatCount(experience.experience)}
        </strong>{" "}
        <span className="text-muted">{HEALTH_COPY.experienceUnit}</span>
      </VitalValue>
    </VitalRows>
  );
}

export { Vitals };
