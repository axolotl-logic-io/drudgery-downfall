"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import type { InboxHabit, InboxItem, InboxTask } from "@/domain/features/inbox/inbox-item.ts";
import { withSuggestionChange } from "@/rules/features/goals/goal-suggestions.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Icon } from "@/web/base/icon.tsx";
import { TaskCheck } from "@/web/base/task-check.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { itemText } from "@/web/features/inbox/item-text.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";
import { useHabitMarks } from "@/web/features/streaks/use-habit-days.ts";

function ItemControl({
  item,
  onCheck,
  onMark,
}: {
  readonly item: InboxItem;
  readonly onCheck: (item: InboxTask) => void;
  readonly onMark: (item: InboxHabit, done: boolean) => void;
}): JSX.Element {
  const t = useTranslations();
  switch (item.kind) {
    case "habit":
      return (
        <span className="grid size-target shrink-0">
          <HabitDay
            asksFirst={true}
            date={item.today}
            onMark={(done): void => {
              onMark(item, done);
            }}
            record={item}
            today={item.today}
          />
        </span>
      );
    case "task": {
      const { text, checkedOff } = item.task;
      return (
        <TaskCheck
          checked={checkedOff}
          label={t("passages.toggle", { text, checkedOff: String(checkedOff) })}
          onChange={(): void => {
            onCheck(item);
          }}
        />
      );
    }
    case "essay":
      return (
        <span className="grid size-target shrink-0 place-items-center">
          <Icon name="list-essay" tone="primary" size="choice" />
        </span>
      );
    default:
      return item satisfies never;
  }
}

/** One thing to do for a goal. It stays when it's done, so that someone can take that back. */
function SuggestedItem({
  item,
  onChange,
}: {
  readonly item: InboxItem;
  /** Runs when someone checks or marks the item, before the server saves it. */
  readonly onChange: () => void;
}): JSX.Element {
  const t = useTranslations();
  const [shown, show] = useOptimistic(item, withSuggestionChange);
  const { run } = usePassageChangeAction();
  const mark = useHabitMarks();

  function check({ id, goal, passage, task }: InboxTask): void {
    const checkedOff = !task.checkedOff;
    onChange();
    reportAsyncEventFailure(
      run(
        { goalId: goal.id, passageId: passage.id, change: { kind: "check", id, checkedOff } },
        {
          show: (): void => {
            show({ kind: "check", checkedOff });
          },
        },
      ),
    );
  }

  function markToday({ goal, habit, today: date }: InboxHabit, done: boolean): void {
    if (habit.taskNumber !== null) {
      onChange();
      reportAsyncEventFailure(
        mark({ goalId: goal.id, number: habit.taskNumber, date, done }, date, () => {
          show({ kind: "mark", date, done });
        }),
      );
    }
  }

  return (
    <div className="-ms-2 flex min-w-0 items-center gap-1">
      <ItemControl item={shown} onCheck={check} onMark={markToday} />
      <span className="flex min-w-0 flex-col items-start">
        <TextLink
          href={goalPath(shown.goal.id, shown.id)}
          quiet={true}
          className="inline-flex min-h-6 min-w-6 items-center wrap-anywhere data-[completed=true]:text-muted data-[completed=true]:line-through"
          data-completed={shown.kind === "task" && shown.task.checkedOff}
        >
          {itemText(t, shown)}
        </TextLink>
        {shown.kind === "habit" && <AimCount habit={shown.habit} />}
      </span>
    </div>
  );
}

export { SuggestedItem };
