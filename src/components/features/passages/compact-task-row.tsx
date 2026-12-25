"use client";

import type { JSX, MouseEvent } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { CompactTally } from "@/components/features/tallies/tally-card.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import type { TallyOf } from "@/hooks/features/tallies/use-tally-cards.ts";

function RepeatBadge({
  task,
}: {
  readonly task: Task;
}): JSX.Element | undefined {
  if (!task.recurring) {
    return undefined;
  }
  return (
    <span role="img" aria-label={CADENCE_COPY.repeats(task.cadence)}>
      <Icon name="repeat" />
    </span>
  );
}

// A task's short line on its grimoire's card on Grimoires.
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
          label={PASSAGES_COPY.toggle(text, checkedOff)}
          onChange={toggle}
        />
      )}
      {showNumber === true && taskNumber !== null && (
        <span className="text-xs text-muted">
          {GRIMOIRES_PAGE_COPY.taskNumber(taskNumber)}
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
