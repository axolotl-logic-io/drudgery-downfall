import type { JSX } from "react";
import { ProgressBar } from "@/components/base/progress-bar.tsx";
import { EXPERIENCE_COPY } from "@/copy/features/experience/experience.ts";
import type { Experience } from "@/domain/features/experience/experience.ts";

// The bar toward the next circle.
function CircleProgress({
  experience: { circle, circleStart, experience, nextCircleStart },
}: {
  readonly experience: Experience;
}): JSX.Element {
  return (
    <ProgressBar
      tone="experience"
      aria-label={EXPERIENCE_COPY.progressLabel(circle + 1)}
      className="h-2.5"
      max={nextCircleStart - circleStart}
      value={experience - circleStart}
    />
  );
}

export { CircleProgress };
