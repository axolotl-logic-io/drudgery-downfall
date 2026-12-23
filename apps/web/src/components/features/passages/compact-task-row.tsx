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
  item,
}: {
  readonly item: Task;
}): JSX.Element | undefined {
  if (!item.recurring) {
    return undefined;
  }
  return (
    <span role="img" aria-label={CADENCE_COPY.repeats(item.cadence)}>
      <Icon name="repeat" />
    </span>
  );
}

// A task's short line on a passage's card.
function CompactTaskRow({
  item,
  words,
  toggleLabel,
  hasCheckbox,
  showNumber,
  busy,
  card,
  toggle,
  openChange,
}: {
  readonly item: Task;
  readonly words: JSX.Element;
  readonly toggleLabel: string;
  readonly hasCheckbox: boolean;
  readonly showNumber: boolean;
  readonly busy: boolean;
  readonly card: TallyOf | undefined;
  readonly toggle: () => void;
  readonly openChange: (event: MouseEvent<HTMLButtonElement>) => void;
}): JSX.Element {
  const { text, checkedOff, taskNumber } = item;
  return (
    <li className="flex min-w-0 items-center gap-1.5 border-line/35 not-last:border-b">
      {hasCheckbox === true && (
        <TaskCheck
          compact={true}
          checked={checkedOff}
          busy={busy}
          label={`${toggleLabel} ${text}`}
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
        onClick={openChange}
        disabled={busy}
        aria-haspopup="dialog"
      >
        <span className="wrap-anywhere">{words}</span>
      </Button>
      <RepeatBadge item={item} />
      {card !== undefined && <CompactTally {...card} />}
    </li>
  );
}

export { CompactTaskRow, RepeatBadge };
