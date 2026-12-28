"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId, useOptimistic, useRef } from "react";
import { EmptyText } from "@/client/base/form-message.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { Heading, TextLink } from "@/client/base/typography.tsx";
import {
  RepeatBadge,
  TaskToggle,
} from "@/client/features/passages/task-row-parts.tsx";
import { useKeptFocus } from "@/client/features/passages/use-kept-focus.ts";
import {
  runIn,
  usePassageChangeAction,
} from "@/client/features/passages/use-passage-changes.ts";
import type { TaskRuns } from "@/client/features/passages/use-task-runs.ts";
import { withCheck } from "@/client/features/passages/with-check.ts";
import { EditableTask } from "@/client/features/priorities/editable-task.tsx";
import { formatCount } from "@/client/shared/utils/count.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { RankedTask } from "@/domain/features/priorities/priority-pair.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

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
  const { grimoire, passage, rating, volatility } = task;
  return (
    <li className="flex min-w-0 items-center gap-x-1 py-1">
      <TaskToggle task={task} busy={false} onSave={onSave} />
      <span className="min-w-6 text-end text-sm text-muted tabular-nums">
        {formatCount(rank)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <EditableTask task={task} variant="item" />
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 px-2 text-xs text-muted">
            <TextLink
              href={grimoirePath(grimoire.id, passage.id)}
              quiet={true}
              className="inline-flex min-h-6 min-w-0 items-center wrap-anywhere"
            >
              {t("home.passageName", {
                grimoire: grimoire.name,
                passage: passage.name,
              })}
            </TextLink>
            <RepeatBadge task={task} inline={true} />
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

function TaskRanking({
  tasks,
}: {
  readonly tasks: readonly RankedTask[];
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [shown, showCheck] = useOptimistic(tasks, withCheck<RankedTask>);
  const { run } = usePassageChangeAction();
  const keepFocus = useKeptFocus(() => headingRef.current);
  function didSave(
    { grimoire, passage }: RankedTask,
    change: TaskChange,
  ): Promise<boolean> {
    keepFocus(change);
    return runIn(grimoire.id, run)(passage.id, change, {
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
                onSave={(change: TaskChange): Promise<boolean> =>
                  didSave(task, change)
                }
              />
            ))}
          </ol>
        </>
      )}
    </Stack>
  );
}

export { TaskRanking };
