"use client";

import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { SearchHighlight } from "@/web/base/search-highlight.tsx";
import { TaskCheck } from "@/web/base/task-check.tsx";
import { isDone } from "@/web/features/passages/passage-filters.ts";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { TimeAdd } from "@/web/features/schedules/time-add.tsx";

function TaskToggle({
  task: { id, text, checkedOff, recurring },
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
    reportAsyncEventFailure(onSave({ kind: "check", id, checkedOff: recurring || !checkedOff }));
  }
  if (recurring) {
    return <TimeAdd text={text} busy={busy} compact={compact} onAdd={toggle} />;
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

function TaskTitle({
  task,
  href,
  match = "",
  variant = "item",
  className,
}: {
  readonly task: Task;
  /** The item's own page. */
  readonly href: Route;
  readonly match?: string;
  readonly variant?: "item" | "title";
  readonly className?: string;
}): JSX.Element {
  return (
    <Link
      href={href}
      {...buttonAppearance({
        variant,
        className: mergeClasses("min-w-0 whitespace-pre-wrap", className),
      })}
      data-completed={isDone(task)}
    >
      <SearchHighlight text={task.text} query={match} />
    </Link>
  );
}

export { TaskTitle, TaskToggle };
