"use client";

import { useTranslations } from "next-intl";
import type { JSX, MouseEvent } from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { Icon } from "@/client/base/icon.tsx";
import { mergeClasses } from "@/client/base/merge-classes.ts";
import { TaskCheck } from "@/client/base/task-check.tsx";
import type { TaskRuns } from "@/client/features/passages/use-task-runs.ts";
import { CompactTally } from "@/client/features/tallies/tally-card.tsx";
import type { TallyOf } from "@/client/features/tallies/use-tally-cards.ts";
import type { Task } from "@/domain/features/passages/task.ts";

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

function CompactTaskRow({
  task,
  hasCheckbox,
  showNumber,
  busy,
  card,
  onSave,
  onEdit,
}: {
  readonly task: Task;
  readonly hasCheckbox: boolean;
  readonly showNumber: boolean;
  readonly busy: boolean;
  readonly card: TallyOf | undefined;
  readonly onSave: TaskRuns["run"];
  readonly onEdit: (opener: HTMLElement) => void;
}): JSX.Element {
  const t = useTranslations();
  const { id, text, checkedOff, taskNumber } = task;
  function toggle(): void {
    reportAsyncEventFailure(
      onSave({ kind: "check", id, checkedOff: !checkedOff }),
    );
  }
  function edit(event: MouseEvent<HTMLButtonElement>): void {
    onEdit(event.currentTarget);
  }
  return (
    <li className="flex min-w-0 items-center gap-1.5 border-line-row not-last:border-b">
      {hasCheckbox === true && (
        <TaskCheck
          compact={true}
          checked={checkedOff}
          busy={busy}
          label={t("passages.toggle", { text, checkedOff: String(checkedOff) })}
          onChange={toggle}
        />
      )}
      {showNumber === true && taskNumber !== null && (
        <span className="text-xs text-muted">
          {t("grimoiresPage.taskNumber", { number: taskNumber })}
        </span>
      )}
      <Button
        variant="item"
        className="min-w-0 flex-1"
        data-completed={checkedOff || undefined}
        onClick={edit}
        disabled={busy}
        aria-haspopup="dialog"
      >
        <span className="wrap-anywhere">{text}</span>
      </Button>
      <RepeatBadge task={task} />
      {card !== undefined && <CompactTally {...card} />}
    </li>
  );
}

export { CompactTaskRow, RepeatBadge };
