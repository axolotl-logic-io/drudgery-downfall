"use client";

import type { Route } from "next";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { TaskTitle, TaskToggle } from "@/web/features/passages/task-row-parts.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { ScheduleBadge } from "@/web/features/schedules/schedule-badge.tsx";
import { CompactTally } from "@/web/features/tallies/tally-card.tsx";
import type { TallyOf } from "@/web/features/tallies/use-tally-cards.ts";

function CompactTaskRow({
  task,
  passage,
  href,
  showNumber,
  busy,
  card,
  onSave,
}: {
  readonly task: Task;
  readonly passage: Passage;
  /** The item's own page. */
  readonly href: Route;
  readonly showNumber: boolean;
  readonly busy: boolean;
  readonly card: TallyOf | undefined;
  readonly onSave: TaskRuns["run"];
}): JSX.Element {
  const t = useTranslations();
  const { taskNumber } = task;
  return (
    <li className="flex min-w-0 items-center gap-1.5 border-line-row not-last:border-b">
      {passage.type !== "tally" && (
        <TaskToggle task={task} busy={busy} compact={true} onSave={onSave} />
      )}
      {showNumber === true && taskNumber !== null && (
        <span className="text-xs text-muted">
          {t("goalsPage.taskNumber", { number: taskNumber })}
        </span>
      )}
      <TaskTitle task={task} href={href} className="flex-1" />
      <ScheduleBadge task={task} />
      {card !== undefined && <CompactTally {...card} />}
    </li>
  );
}

export { CompactTaskRow };
