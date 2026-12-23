import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { Panel } from "@/components/base/panel.tsx";
import { ProgressBar } from "@/components/base/progress-bar.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { EXPERIENCE_ID } from "@/components/features/experience/experience-id.ts";
import { ProgressRing } from "@/components/features/experience/progress-ring.tsx";
import { EXPERIENCE_COPY } from "@/copy/features/experience/experience.ts";
import { formatCount } from "@/copy/shared/count.ts";
import type { Experience } from "@/domain/features/experience/experience.ts";
import { nextTitleOf } from "@/rules/features/experience/experience.ts";

// The user's circle: its number in a ring that fills as they near the next
// circle. The ring is decoration; the words say the circle.
function CircleRing({
  experience,
}: {
  readonly experience: Experience;
}): JSX.Element {
  return (
    <p className="relative grid size-28 shrink-0 place-items-center text-(color:--ring-ink) sm:size-33">
      <ProgressRing experience={experience} />
      <span className="absolute top-1/5 font-label text-sm font-semibold tracking-(--label-tracking) text-label-ink label-case label-caps">
        {EXPERIENCE_COPY.circleLabel}
      </span>{" "}
      <span className="relative font-(family-name:--numeral-font) text-5xl leading-none font-bold lining-nums tabular-nums circle-number">
        {formatCount(experience.circle)}
      </span>
    </p>
  );
}

// The bar toward the next circle.
function CircleProgress({
  experience,
  compact = false,
}: {
  readonly experience: Experience;
  readonly compact?: boolean;
}): JSX.Element {
  const size = compact === true ? "h-2.5" : "mt-2 h-3.5";
  const { circle, circleStart, nextCircleStart } = experience;
  return (
    <ProgressBar
      tone="experience"
      aria-label={EXPERIENCE_COPY.progressLabel(circle + 1)}
      className={size}
      max={nextCircleStart - circleStart}
      value={experience.experience - circleStart}
    />
  );
}

// The head of Profile: the user's circle and title, beside their name (the
// children), with a bar filling toward the next circle, the experience it
// still needs, and the next title to reach, if any is left.
function ExperienceCard({
  experience,
  children,
}: {
  readonly experience: Experience;
  readonly children: ReactNode;
}): JSX.Element {
  const { circle, title, nextCircleStart } = experience;
  const next = nextTitleOf(circle);
  return (
    <Panel
      as="section"
      flush={true}
      aria-label={EXPERIENCE_COPY.heading}
      id={EXPERIENCE_ID}
    >
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:gap-6 sm:text-start">
        <CircleRing experience={experience} />
        <Stack align="center" className="w-full flex-1 sm:items-start" gap={2}>
          {children}
          <p className="rounded-full bg-(--hud-ink) px-3 py-0.5 text-xs font-extrabold tracking-circle-title text-(color:--hud-gold) uppercase">
            {title}
          </p>
          <CircleProgress experience={experience} />
          <p className="flex w-full flex-wrap justify-between gap-x-3 text-sm [&>strong]:text-experience">
            <strong>{EXPERIENCE_COPY.experience(experience.experience)}</strong>{" "}
            <span className="text-muted">
              {EXPERIENCE_COPY.toNext(
                nextCircleStart - experience.experience,
                circle + 1,
              )}
            </span>
          </p>
          {next !== undefined && (
            <p className="flex items-start gap-2 text-sm text-muted">
              <Icon name="flag" />
              {EXPERIENCE_COPY.nextTitle(next.title, next.circle)}
            </p>
          )}
        </Stack>
      </div>
    </Panel>
  );
}

export { CircleProgress, ExperienceCard };
