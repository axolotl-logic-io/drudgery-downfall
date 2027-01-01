"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId, useOptimistic, useRef } from "react";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { RankedTask } from "@/domain/features/priorities/priority-pair.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading, TextLink } from "@/web/base/typography.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { TaskTitle, TaskToggle } from "@/web/features/passages/task-row-parts.tsx";
import { useKeptFocus } from "@/web/features/passages/use-kept-focus.ts";
import { runIn, usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { withCheck } from "@/web/features/passages/with-check.ts";
import { ScheduleBadge } from "@/web/features/schedules/schedule-badge.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

// An answer changes volatility by about 0.00001.
const VOLATILITY = new Intl.NumberFormat("en", {
  minimumFractionDigits: 6,
  maximumFractionDigits: 6,
});

function RankedRow({
  task,
  rank,
  onSave,
}: {
  readonly task: RankedTask;
  readonly rank: number;
  readonly onSave: TaskRuns["run"];
}): JSX.Element {
  const t = useTranslations();
  const { goal, passage, rating, volatility } = task;
  return (
    <li className="flex min-w-0 items-center gap-x-1 py-1">
      <TaskToggle task={task} busy={false} onSave={onSave} />
      <span className="min-w-6 text-end text-sm text-muted tabular-nums">{formatCount(rank)}</span>
      <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <TaskTitle task={task} href={goalPath(task.goal.id, task.id)} />
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 px-2 text-xs text-muted">
            <TextLink
              href={goalPath(goal.id, passage.id)}
              quiet={true}
              className="inline-flex min-h-6 min-w-0 items-center wrap-anywhere"
            >
              {t("goalsPage.collectionIn", {
                collection: passageName(t, passage),
                goal: goal.name,
              })}
            </TextLink>
            <ScheduleBadge task={task} inline={true} />
          </span>
        </div>
        <dl className="flex gap-x-4 px-2 text-sm tabular-nums sm:text-end">
          <div>
            <dt className="text-xs text-muted">{t("priorities.rating")}</dt>
            <dd>{formatCount(rating)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t("priorities.volatility")}</dt>
            <dd>{VOLATILITY.format(volatility)}</dd>
          </div>
        </dl>
      </div>
    </li>
  );
}

function TaskRanking({ tasks }: { readonly tasks: readonly RankedTask[] }): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [shown, showCheck] = useOptimistic(tasks, withCheck<RankedTask>);
  const { run } = usePassageChangeAction();
  const keepFocus = useKeptFocus(() => headingRef.current);
  function didSave({ goal, passage }: RankedTask, change: TaskChange): Promise<boolean> {
    keepFocus(change);
    return runIn(goal.id, run)(passage.id, change, {
      show: (): void => {
        if (change.kind === "check") {
          showCheck(change);
        }
      },
    });
  }
  return (
    <Stack as="section" aria-labelledby={headingId} gap={2}>
      <Heading ref={headingRef} id={headingId} tabIndex={-1}>
        {t("priorities.rankingHeading")}
      </Heading>
      {shown.length === 0 ? (
        <EmptyText>{t("priorities.rankingEmpty")}</EmptyText>
      ) : (
        <>
          <p className="text-sm text-muted">{t("priorities.rankingDetail")}</p>
          <ol className="flex min-w-0 flex-col divide-y divide-line-row">
            {shown.map((task, index) => (
              <RankedRow
                key={task.id}
                task={task}
                rank={index + 1}
                onSave={(change: TaskChange): Promise<boolean> => didSave(task, change)}
              />
            ))}
          </ol>
        </>
      )}
    </Stack>
  );
}

export { TaskRanking };
