"use client";

import { type JSX, useId, useRef } from "react";
import { Button } from "@/components/base/button.tsx";
import { EmptyText } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { TextLink } from "@/components/base/typography.tsx";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { InboxTask } from "@/domain/features/inbox/inbox-task.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { awakeTasks } from "@/rules/features/inbox/inbox.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

// A task's key among every grimoire's.
function rowKey({ grimoire, number }: InboxTask): string {
  return `${grimoire.id}-${number}`;
}

function InboxRow({
  task,
  onCheckOff,
  onSnooze,
}: {
  readonly task: InboxTask;
  readonly onCheckOff: (task: InboxTask) => void;
  readonly onSnooze: (task: InboxTask) => void;
}): JSX.Element {
  const checkId = useId();
  const { text, grimoire } = task;
  function checkOff(): void {
    onCheckOff(task);
  }
  function snooze(): void {
    onSnooze(task);
  }
  return (
    <li
      className="flex min-w-0 items-center gap-x-1.5 border-line-row py-1 not-last:border-b"
      data-inbox-task={rowKey(task)}
    >
      <TaskCheck
        checked={false}
        id={checkId}
        label={PASSAGES_COPY.toggle(text, false)}
        onChange={checkOff}
      />
      <div className="min-w-0 flex-1 wrap-anywhere">
        <label className="block" htmlFor={checkId}>
          {text}
        </label>
        <span className="text-xs text-muted">
          {task.kind === "recurring" &&
            `${CADENCE_COPY.words(task.cadence).label} · `}
          <TextLink href={grimoirePath(grimoire.id)}>{grimoire.name}</TextLink>
        </span>
      </div>
      <Button
        variant="secondary"
        size="sm"
        aria-label={INBOX_COPY.snoozeTask(text)}
        onClick={snooze}
      >
        {INBOX_COPY.snooze}
      </Button>
    </li>
  );
}

// The user's unfinished tasks that they haven't snoozed, in the order given.
// Checking off or snoozing a task takes its row away, so the same control of
// the next row takes the focus. With every row gone, Unsnooze all brings back
// the tasks they snoozed, if any.
function Inbox({
  tasks,
  onCheckOff,
  onSnooze,
  onUnsnoozeAll,
}: {
  // Snoozed tasks included.
  readonly tasks: readonly InboxTask[];
  readonly onCheckOff: (task: InboxTask) => void;
  readonly onSnooze: (task: InboxTask) => void;
  readonly onUnsnoozeAll: () => void;
}): JSX.Element {
  const awake = awakeTasks(tasks);
  const rootRef = useRef<HTMLDivElement>(null);
  const focusNext = useNextFocus();
  function focusAfter(task: InboxTask, control: "button" | "input"): void {
    const index = awake.indexOf(task);
    const next = awake[index + 1] ?? awake[index - 1];
    focusNext(() =>
      next === undefined
        ? rootRef.current
        : rootRef.current?.querySelector<HTMLElement>(
            `[data-inbox-task="${rowKey(next)}"] ${control}`,
          ),
    );
  }
  function checkOff(task: InboxTask): void {
    focusAfter(task, "input");
    onCheckOff(task);
  }
  function snooze(task: InboxTask): void {
    focusAfter(task, "button");
    onSnooze(task);
  }
  function unsnoozeAll(): void {
    focusNext(() => rootRef.current?.querySelector<HTMLElement>("input"));
    onUnsnoozeAll();
  }
  return (
    <div ref={rootRef} tabIndex={-1}>
      {awake.length === 0 ? (
        <Stack gap={2} align="start">
          <EmptyText>{INBOX_COPY.empty}</EmptyText>
          {tasks.length > 0 && (
            <Button variant="secondary" size="sm" onClick={unsnoozeAll}>
              {INBOX_COPY.unsnoozeAll}
            </Button>
          )}
        </Stack>
      ) : (
        <ul aria-label={INBOX_COPY.heading}>
          {awake.map((task) => (
            <InboxRow
              key={rowKey(task)}
              task={task}
              onCheckOff={checkOff}
              onSnooze={snooze}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export { Inbox };
