"use client";

import { useTranslations } from "next-intl";
import type { JSX, MouseEvent } from "react";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { SearchHighlight } from "@/web/base/search-highlight.tsx";
import { TaskCheck } from "@/web/base/task-check.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { itemWords } from "@/web/shared/features/passages/item-words.ts";

function RepeatBadge({
  task,
  inline = false,
}: {
  readonly task: Task;
  readonly inline?: boolean;
}): JSX.Element | undefined {
  const t = useTranslations();
  if (!task.recurring) {
    return undefined;
  }
  return (
    <span
      role="img"
      aria-label={t(`cadence.${task.cadence}.repeats`)}
      className={mergeClasses(
        "flex shrink-0 items-center gap-1 text-xs text-muted",
        !inline && "max-sm:flex-col max-sm:gap-0",
      )}
    >
      <Icon name="repeat" />
      {t(`cadence.${task.cadence}.label`)}
    </span>
  );
}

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
    reportAsyncEventFailure(
      onSave({ kind: "check", id, checkedOff: !checkedOff }),
    );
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
  task: { text, checkedOff },
  passage: { type },
  busy,
  match = "",
  variant = "item",
  className,
  onEdit,
}: {
  readonly task: Task;
  readonly passage: Passage;
  readonly busy: boolean;
  readonly match?: string;
  readonly variant?: "item" | "title";
  readonly className?: string;
  readonly onEdit: (opener: HTMLElement) => void;
}): JSX.Element {
  const t = useTranslations();
  function edit(event: MouseEvent<HTMLButtonElement>): void {
    onEdit(event.currentTarget);
  }
  return (
    <Button
      variant={variant}
      className={mergeClasses("min-w-0 whitespace-pre-wrap", className)}
      data-completed={type === "task" && checkedOff}
      aria-label={t("taskEdit.edit", {
        label: t(`${itemWords(type)}.editTask`),
        text,
      })}
      aria-haspopup="dialog"
      disabled={busy}
      onClick={edit}
    >
      <SearchHighlight text={text} query={match} />
    </Button>
  );
}

export { RepeatBadge, TaskTitle, TaskToggle };
