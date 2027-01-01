"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Panel } from "@/web/base/panel.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { ItemActions } from "@/web/features/passages/item-actions.tsx";
import { ItemCalendar } from "@/web/features/passages/item-calendar.tsx";
import { ItemConsistency } from "@/web/features/passages/item-consistency.tsx";
import { HabitProgress, TaskProgress } from "@/web/features/passages/item-progress.tsx";
import { ItemSchedule } from "@/web/features/passages/item-schedule.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useHabitDays } from "@/web/features/streaks/use-habit-days.ts";
import { TallyCard } from "@/web/features/tallies/tally-card.tsx";
import { useTallyCards } from "@/web/features/tallies/use-tally-cards.ts";

interface ItemPageProps {
  readonly goalId: GoalId;
  /** The collection that has the item. */
  readonly passage: Passage;
  readonly item: Task;
  readonly history: ItemHistory;
  readonly today: LocalDate;
  readonly moveGoals: readonly MoveGoal[];
  readonly tallies?: TallyGoal | undefined;
}

interface ShownItem {
  readonly item: Task;
  readonly history: ItemHistory;
}

/** A habit and its days after someone adds a time to a date, or takes one back. */
function withDay(
  { item, history }: ShownItem,
  { date, done, today }: { date: LocalDate; done: boolean; today: LocalDate },
): ShownItem {
  const { since, checkOffs: days } = history;
  const earlier = { before: since, length: 0 };
  const marked = withMark({ habit: item, since, days, earlier }, { date, done }, today);
  return { item: marked.habit, history: { ...history, checkOffs: marked.days } };
}

function ItemPage({
  goalId,
  passage,
  item: saved,
  history: savedHistory,
  today,
  moveGoals,
  tallies,
}: ItemPageProps): JSX.Element {
  const t = useTranslations();
  const changes = usePassageChanges(goalId);
  const card = useTallyCards(goalId, tallies, changes.busy)(saved);
  const [{ item, history }, showDay] = useOptimistic(
    { item: saved, history: savedHistory },
    withDay,
  );
  const days = useHabitDays(goalId, item.taskNumber, today, (date, done) => {
    showDay({ date, done, today });
  });
  const { type: kind } = passage;
  const isHabit = kind === "habit";
  const { label, taskNumber } = item;
  const actions = { item, passage, changes };
  let progress = <TaskProgress {...actions} />;
  if (card !== undefined) {
    progress = <TallyCard {...card} />;
  } else if (isHabit) {
    progress = <HabitProgress habit={item} today={today} days={days} />;
  }
  return (
    <PageWorkspace inset="padded">
      <Panel variant="feature">
        <Stack gap={3}>
          {progress}
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm wrap-anywhere text-muted empty:hidden">
            {taskNumber !== null && (
              <span>{t("passages.taskNumber", { kind, number: taskNumber })}</span>
            )}
            {label !== null && <span>{t("itemPage.label", { name: label.name })}</span>}
          </span>
        </Stack>
      </Panel>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Stack gap={4}>
          <ItemSchedule {...actions} />
          {(isHabit || kind === "tally") && (
            <ItemConsistency kind={kind} item={item} history={history} today={today} />
          )}
        </Stack>
        <ItemCalendar
          history={history}
          isTally={kind === "tally"}
          today={today}
          {...(isHabit && { days })}
        />
      </div>
      <ItemActions {...actions} goalId={goalId} moveGoals={moveGoals} />
    </PageWorkspace>
  );
}

export { ItemPage };
