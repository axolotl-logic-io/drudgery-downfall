import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { ProgressBar } from "@/components/base/progress-bar.tsx";
import type { Experience } from "@/domain/features/experience/experience.ts";

function CircleProgress({
  experience: { circle, circleStart, experience, nextCircleStart },
}: {
  readonly experience: Experience;
}): JSX.Element {
  const t = useTranslations();
  return (
    <ProgressBar
      tone="experience"
      aria-label={t("experience.progressLabel", { next: circle + 1 })}
      className="h-2.5"
      max={nextCircleStart - circleStart}
      value={experience - circleStart}
    />
  );
}

export { CircleProgress };
