"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { InboxItem, InboxPart, InboxTask } from "@/domain/features/inbox/inbox-item.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { ReorderableItem } from "@/web/base/reorderable-item.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskRow } from "@/web/features/passages/task-row.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";

interface TaskHandlers {
  readonly busy: boolean;
  readonly onSave: TaskRuns["run"];
  readonly onOpen: (choice: TaskDialogChoice) => void;
}

function KindIcon({ kind }: Pick<InboxPart, "kind">): JSX.Element {
  return (
    <span className="grid size-target place-items-center">
      <Icon name={`list-${kind}`} tone="primary" size="choice" />
    </span>
  );
}

function GoalLink({ goal }: Pick<InboxItem, "goal">): JSX.Element {
  return (
    <TextLink
      href={goalPath(goal.id)}
      quiet={true}
      className="pointer-events-auto inline-flex min-h-6 min-w-0 items-center wrap-anywhere"
    >
      {goal.name}
    </TextLink>
  );
}

function InboxTaskRow({
  item: { task, goal, passage },
  snooze,
  busy,
  onSave,
  onOpen,
}: TaskHandlers & {
  readonly item: InboxTask;
  readonly snooze: ReactNode;
}): JSX.Element {
  return (
    <TaskRow
      task={task}
      passage={passage}
      href={goalPath(goal.id, task.id)}
      match=""
      busy={busy}
      onSave={onSave}
      onOpen={onOpen}
      detail={<GoalLink goal={goal} />}
      action={snooze}
    />
  );
}

/** An essay or a Zotero list, which someone works on at its own page. */
function InboxPartRow({
  item: { id, kind, goal, passage },
  snooze,
}: {
  readonly item: InboxPart;
  readonly snooze: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const href = goalPath(goal.id, id);
  const name = passageName(t, passage);
  return (
    <ReorderableItem id={id} className="relative grid min-w-0 grid-cols-control-row items-center">
      <span className="row-span-2">
        <KindIcon kind={kind} />
      </span>
      <Link
        href={href}
        {...buttonAppearance({ variant: "item", className: "min-h-0 min-w-0 pt-2 pb-0" })}
      >
        {name}
      </Link>
      <span className="row-span-2 flex items-center">
        <TextLink href={href} aria-label={t(`inbox.open.${kind}`, { name })} className="text-sm">
          {t(`inbox.work.${kind}`)}
        </TextLink>
        {snooze}
      </span>
      <span className="col-start-2 px-2 pb-1 text-xs text-muted">
        <GoalLink goal={goal} />
      </span>
    </ReorderableItem>
  );
}

function InboxRow({
  item,
  onSnooze,
  ...handlers
}: TaskHandlers & {
  readonly item: InboxItem;
  readonly onSnooze: (item: InboxItem) => void;
}): JSX.Element {
  const t = useTranslations();
  const text = "task" in item ? item.task.text : passageName(t, item.passage);
  const snooze = (
    <Button
      variant="icon"
      size="sm"
      data-snooze={true}
      label={t("inbox.snoozeTask", { text })}
      title={t("inbox.snooze")}
      onClick={(): void => {
        onSnooze(item);
      }}
    >
      <Icon name="snooze" size="heading" />
    </Button>
  );
  return "task" in item ? (
    <InboxTaskRow {...handlers} item={item} snooze={snooze} />
  ) : (
    <InboxPartRow item={item} snooze={snooze} />
  );
}

export type { TaskHandlers };
export { InboxRow };
