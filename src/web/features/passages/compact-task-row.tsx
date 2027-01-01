"use client";

import type { Route } from "next";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import {
  HabitCounter,
  HabitIcon,
  TaskTitle,
  TaskToggle,
} from "@/web/features/passages/task-row-parts.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { ScheduleBadge } from "@/web/features/schedules/schedule-badge.tsx";

function CompactTaskRow({
  task,
  href,
  showNumber,
  busy,
  onSave,
}: {
  readonly task: Task;
  /** The item's own page. */
  readonly href: Route;
  readonly showNumber: boolean;
  readonly busy: boolean;
  readonly onSave: TaskRuns["run"];
}): JSX.Element {
  const t = useTranslations();
  const { taskNumber, recurring } = task;
  const number = showNumber && taskNumber !== null && (
    <span className="text-xs text-muted">{t("goalsPage.taskNumber", { number: taskNumber })}</span>
  );
  const row = "flex min-w-0 items-center gap-1.5 border-line-row not-last:border-b";
  if (recurring) {
    return (
      <li className={mergeClasses(row, "@max-sm:flex-wrap @max-sm:gap-y-0 @max-sm:pb-2")}>
        <HabitIcon />
        {number}
        <span className="flex min-w-0 flex-1 flex-col pb-1 @max-sm:basis-48">
          <TaskTitle task={task} href={href} className="min-h-0 pt-2 pb-1" />
          <span className="px-2">
            <AimCount habit={task} />
          </span>
        </span>
        <HabitCounter habit={task} onSave={onSave} className="@max-sm:ms-14.5" />
      </li>
    );
  }
  return (
    <li className={row}>
      <TaskToggle task={task} busy={busy} compact={true} onSave={onSave} />
      {number}
      <TaskTitle task={task} href={href} className="flex-1" />
      <ScheduleBadge task={task} />
    </li>
  );
}

export { CompactTaskRow };
