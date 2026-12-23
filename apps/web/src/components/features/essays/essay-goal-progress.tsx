import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ProgressBar } from "@/components/base/progress-bar.tsx";
import { paragraphGoal } from "@/components/features/essays/essay-goal.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

interface GoalProgressProps {
  readonly label: string;
  readonly count: number;
  readonly goal: number;
  readonly amount: (count: number) => string;
  readonly progress: (count: number, goal: number) => string;
}

function GoalProgress({
  label,
  count,
  goal,
  amount,
  progress,
}: GoalProgressProps): JSX.Element {
  const remaining = goal - count;
  const isReached = remaining <= 0;
  let status: string = ESSAY_COPY.goalReached;
  let tone: "primary" | "reached" = "reached";
  if (!isReached) {
    tone = "primary";
    status = ESSAY_COPY.goalRemaining(amount(remaining));
  }
  return (
    <div className="grid min-w-0 gap-1 text-sm text-muted tabular-nums">
      <p>{label}</p>
      <p>
        <strong className="text-foreground">
          {ESSAY_COPY.wordCount(count)}
        </strong>
        {` / ${amount(goal)}`}
      </p>
      <ProgressBar
        className="h-1.5"
        tone={tone}
        value={Math.min(count, goal)}
        max={goal}
        aria-label={label}
        aria-valuetext={progress(count, goal)}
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
  stacked = false,
}: {
  readonly wordGoal: number;
  readonly words: number;
  readonly paragraphs: number;
  readonly stacked?: boolean;
}): JSX.Element {
  let columns = "grid-cols-2";
  if (stacked === true) {
    columns = "grid-cols-1";
  }
  return (
    <div className={mergeClasses("grid gap-3", columns)}>
      <GoalProgress
        label={ESSAY_COPY.wordGoal}
        count={words}
        goal={wordGoal}
        amount={ESSAY_COPY.words}
        progress={ESSAY_COPY.wordGoalProgress}
      />
      <GoalProgress
        label={ESSAY_COPY.paragraphGoal}
        count={paragraphs}
        goal={paragraphGoal(wordGoal)}
        amount={ESSAY_COPY.paragraphs}
        progress={ESSAY_COPY.paragraphGoalProgress}
      />
    </div>
  );
}

export { EssayGoalProgress };
