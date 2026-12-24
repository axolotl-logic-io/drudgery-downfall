"use client";

import type { JSX, MouseEvent } from "react";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { CompactTally } from "@/components/features/tallies/tally-card.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Task } from "@/domain/features/passages/task.ts";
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

// A task's short line on a passage's card.
function CompactTaskRow({
  task,
  words,
  toggleLabel,
  hasCheckbox,
  showNumber,
  busy,
  card,
  onToggle,
  onEdit,
}: {
  readonly task: Task;
  readonly words: JSX.Element;
  readonly toggleLabel: string;
  readonly hasCheckbox: boolean;
  readonly showNumber: boolean;
  readonly busy: boolean;
  readonly card: TallyOf | undefined;
  readonly onToggle: () => void;
  readonly onEdit: (event: MouseEvent<HTMLButtonElement>) => void;
}): JSX.Element {
  const { checkedOff, taskNumber } = task;
  return (
    <li className="flex min-w-0 items-center gap-1.5 border-line-row not-last:border-b">
      {hasCheckbox === true && (
        <TaskCheck
          compact={true}
          checked={checkedOff}
          busy={busy}
          label={toggleLabel}
          onChange={onToggle}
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
        onClick={onEdit}
        disabled={busy}
        aria-haspopup="dialog"
      >
        <span className="wrap-anywhere">{words}</span>
      </Button>
      <RepeatBadge task={task} />
      {card !== undefined && <CompactTally {...card} />}
    </li>
  );
}

export { CompactTaskRow, RepeatBadge };
