"use client";

import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { SearchHighlight } from "@/web/base/search-highlight.tsx";
import { TaskCheck } from "@/web/base/task-check.tsx";
import { isDone } from "@/web/features/passages/passage-filters.ts";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { TimeCounter } from "@/web/features/schedules/time-counter.tsx";

function TaskToggle({
  task: { id, text, checkedOff },
  busy,
  compact = false,
  onSave,
}: {
  readonly task: Task;
  readonly busy: boolean;
  readonly compact?: boolean;
  readonly onSave: TaskRuns["run"];
}): JSX.Element {
  const t = useTranslations();
  function toggle(): void {
    reportAsyncEventFailure(onSave({ kind: "check", id, checkedOff: !checkedOff }));
  }
  return (
    <TaskCheck
      compact={compact}
      checked={checkedOff}
      busy={busy}
      label={t("passages.toggle", { text, checkedOff: String(checkedOff) })}
      onChange={toggle}
    />
  );
}

/** Stands where a one-off task has its checkbox, so the names line up. */
function HabitIcon(): JSX.Element {
  return (
    <span className="grid size-target shrink-0 place-items-center">
      <Icon name="list-habit" tone="primary" />
    </span>
  );
}

function HabitCounter({
  habit,
  onSave,
  className,
}: {
  readonly habit: Task;
  readonly onSave: TaskRuns["run"];
  readonly className: string;
}): JSX.Element {
  return (
    <TimeCounter
      habit={habit}
      className={className}
      onChange={(done): void => {
        reportAsyncEventFailure(onSave({ kind: "check", id: habit.id, checkedOff: done }));
      }}
    />
  );
}

function TaskTitle({
  task,
  href,
  match = "",
  className,
}: {
  readonly task: Task;
  /** The item's own page. */
  readonly href: Route;
  readonly match?: string;
  readonly className?: string;
}): JSX.Element {
  return (
    <Link
      href={href}
      {...buttonAppearance({
        variant: "item",
        className: mergeClasses("min-w-0 whitespace-pre-wrap", className),
      })}
      data-completed={isDone(task)}
    >
      <SearchHighlight text={task.text} query={match} />
    </Link>
  );
}

export { HabitCounter, HabitIcon, TaskTitle, TaskToggle };
