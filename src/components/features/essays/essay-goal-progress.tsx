import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ProgressBar } from "@/components/base/progress-bar.tsx";
import { paragraphGoal } from "@/components/features/essays/essay-goal.ts";
import { formatCount } from "@/util/shared/count.ts";

interface GoalProgressProps {
  readonly label: string;
  readonly count: number;
  readonly goal: number;
  readonly unit: "words" | "paragraphs";
}

function GoalProgress({
  label,
  count,
  goal,
  unit,
}: GoalProgressProps): JSX.Element {
  const t = useTranslations();
  const goalAmount = t(`essay.${unit}`, { count: goal });
  const remaining = goal - count;
  const isReached = remaining <= 0;
  let status: string = t("essay.goalReached");
  let tone: "primary" | "reached" = "reached";
  if (!isReached) {
    tone = "primary";
    status = t("essay.goalRemaining", {
      amount: t(`essay.${unit}`, { count: remaining }),
    });
  }
  return (
    <div className="grid min-w-0 gap-1 text-sm text-muted tabular-nums">
      <p>{label}</p>
      <p>
        <strong className="text-foreground">{formatCount(count)}</strong>
        {` / ${goalAmount}`}
      </p>
      <ProgressBar
        className="h-1.5"
        tone={tone}
        value={Math.min(count, goal)}
        max={goal}
        aria-label={label}
        aria-valuetext={
          unit === "words"
            ? t("essay.wordGoalProgress", { count, goal })
            : t("essay.paragraphGoalProgress", { count, goal })
        }
      />
      <p className="data-[reached=true]:text-heal" data-reached={isReached}>
        {status}
      </p>
    </div>
  );
}

function EssayGoalProgress({
  wordGoal,
  words,
  paragraphs,
  className,
}: {
  readonly wordGoal: number;
  readonly words: number;
  readonly paragraphs: number;
  readonly className?: string;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className={mergeClasses("grid grid-cols-2 gap-3", className)}>
      <GoalProgress
        label={t("essay.wordGoal")}
        count={words}
        goal={wordGoal}
        unit="words"
      />
      <GoalProgress
        label={t("essay.paragraphGoal")}
        count={paragraphs}
        goal={paragraphGoal(wordGoal)}
        unit="paragraphs"
      />
    </div>
  );
}

export { EssayGoalProgress };
