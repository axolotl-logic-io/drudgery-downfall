"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type {
  InboxHabit,
  InboxItem,
  InboxPart,
  InboxTask,
} from "@/domain/features/inbox/inbox-item.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { ActionsMenu } from "@/web/base/actions-menu.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { itemText } from "@/web/features/inbox/item-text.ts";
import { SnoozeAction, SnoozeButton } from "@/web/features/inbox/snooze.tsx";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskActions } from "@/web/features/passages/task-row.tsx";
import { TaskToggle } from "@/web/features/passages/task-row-parts.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { AimText } from "@/web/features/schedules/aim-count.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";
import { DAY_COLUMN } from "@/web/features/streaks/day-heading.tsx";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";

/** Every row has the same columns. A phone has no room for the first four of the seven days. */
const SUGGESTIONS_ROW =
  "grid grid-cols-suggestions @max-home-week:grid-cols-suggestions-compact @max-home-week:[&>:nth-child(n+2):nth-child(-n+5)]:hidden";

interface SuggestionHandlers {
  readonly busy: boolean;
  /** Adds a time to one of the last seven days, or takes one back. */
  readonly onMark: (item: InboxHabit, date: LocalDate, done: boolean) => void;
  readonly onSave: (
    item: InboxHabit | InboxTask,
    ...change: Parameters<TaskRuns["run"]>
  ) => Promise<boolean>;
  readonly onOpen: (item: InboxHabit | InboxTask, choice: TaskDialogChoice) => void;
  readonly onSnooze: (item: InboxItem) => void;
}

/** What kind of item it is and when it's for, such as "1 of 2 today · Any day". */
function ItemDetail({ item }: { readonly item: InboxItem }): JSX.Element {
  const t = useTranslations();
  if (item.kind === "habit") {
    const { habit } = item;
    return (
      <>
        {habit.aimTimes > 1 && (
          <>
            <AimText habit={habit} />
            {" · "}
          </>
        )}
        {daysText(t, habit.days)}
      </>
    );
  }
  const kind = t(`passages.kinds.${item.kind}`);
  if (item.kind === "task" && item.task.days.length < DAYS_PER_WEEK) {
    return <>{t("consistency.kindAndDays", { kind, days: daysText(t, item.task.days) })}</>;
  }
  return <>{kind}</>;
}

/** Leads to the essay. A longer word than "Write" grows over the empty days before today. */
function WriteLink({ item }: { readonly item: InboxPart }): JSX.Element {
  const t = useTranslations();
  return (
    <span className="flex min-w-0 justify-end">
      <TextLink
        href={goalPath(item.goal.id, item.id)}
        aria-label={t("inbox.open.essay", { name: itemText(t, item) })}
        className="inline-flex min-h-target w-max max-w-34 min-w-full shrink-0 items-center justify-center text-center text-sm font-semibold"
      >
        {t("inbox.work.essay")}
      </TextLink>
    </span>
  );
}

function ItemDay({
  item,
  date,
  busy,
  onMark,
  onSave,
}: Pick<SuggestionHandlers, "busy" | "onMark" | "onSave"> & {
  readonly item: InboxItem;
  readonly date: LocalDate;
}): JSX.Element | undefined {
  const { today } = item;
  if (item.kind === "habit") {
    return (
      <HabitDay
        asksFirst={true}
        date={date}
        onMark={(done): void => {
          onMark(item, date, done);
        }}
        record={item}
        today={today}
      />
    );
  }
  if (date !== today) {
    return undefined;
  }
  return item.kind === "task" ? (
    <span className="grid place-items-center">
      <TaskToggle
        task={item.task}
        busy={busy}
        onSave={(...change): Promise<boolean> => onSave(item, ...change)}
      />
    </span>
  ) : (
    <WriteLink item={item} />
  );
}

function ItemActions({
  item,
  busy,
  onSave,
  onOpen,
  onSnooze,
}: Omit<SuggestionHandlers, "onMark"> & { readonly item: InboxItem }): JSX.Element {
  const t = useTranslations();
  const text = itemText(t, item);
  function snooze(): void {
    onSnooze(item);
  }
  return (
    <>
      <SnoozeButton text={text} onSnooze={snooze} />
      {item.kind === "essay" ? (
        <span className="@home-week:hidden">
          <ActionsMenu label={t("passages.actions", { text })}>
            <SnoozeAction onSnooze={snooze} />
          </ActionsMenu>
        </span>
      ) : (
        <TaskActions
          task={item.kind === "habit" ? item.habit : item.task}
          passage={item.passage}
          busy={busy}
          onSave={(...change): Promise<boolean> => onSave(item, ...change)}
          onOpen={(choice): void => {
            onOpen(item, choice);
          }}
        >
          <SnoozeAction onSnooze={snooze} />
        </TaskActions>
      )}
    </>
  );
}

/** An item with its last seven days. Only a habit has something in the days before today. */
function SuggestionRow({
  item,
  ...handlers
}: SuggestionHandlers & { readonly item: InboxItem }): JSX.Element {
  const t = useTranslations();
  const { id, goal, today } = item;
  return (
    <tr className={mergeClasses(SUGGESTIONS_ROW, "border-t border-line-row")} data-inbox-row={id}>
      <th className="py-2.5 pe-3 text-start font-normal wrap-anywhere" scope="row">
        <TextLink
          href={goalPath(goal.id, id)}
          quiet={true}
          className="inline-flex min-h-6 min-w-6 items-center leading-snug whitespace-pre-wrap"
        >
          {itemText(t, item)}
        </TextLink>
        <span className="block text-xs text-muted">
          <ItemDetail item={item} />
        </span>
      </th>
      {datesUpTo(today, STREAK_TABLE_DAYS).map((date) => (
        <td
          className={mergeClasses(DAY_COLUMN, "grid items-center")}
          data-today={date === today}
          key={date}
        >
          <ItemDay {...handlers} item={item} date={date} />
        </td>
      ))}
      <td className="flex items-center" data-row-actions={true}>
        <ItemActions {...handlers} item={item} />
      </td>
    </tr>
  );
}

export type { SuggestionHandlers };
export { SUGGESTIONS_ROW, SuggestionRow };
