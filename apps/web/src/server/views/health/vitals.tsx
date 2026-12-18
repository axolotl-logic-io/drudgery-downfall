import type { JSX } from "react";
import { CircleProgress } from "@/server/views/experience/experience-card.tsx";
import type { Experience } from "@/shared/domain/experience/experience.ts";
import { MAX_HEALTH } from "@/shared/domain/health/health.ts";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { HEALTH_COPY } from "@/shared/presentation/copy/health.ts";
import { HealthMeter } from "@/shared/presentation/ui/health-meter.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/shared/presentation/ui/vital-rows.tsx";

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
        <Icon className="text-health" name="heart" />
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
        <Icon className="text-experience" name="sparkle" />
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
