"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Panel } from "@/web/base/panel.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { ItemActions } from "@/web/features/passages/item-actions.tsx";
import { ItemConsistency } from "@/web/features/passages/item-consistency.tsx";
import { HabitProgress, TaskProgress } from "@/web/features/passages/item-progress.tsx";
import { ItemSchedule } from "@/web/features/passages/item-schedule.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useHabitDays } from "@/web/features/streaks/use-habit-days.ts";

interface ItemPageProps {
  readonly goalId: GoalId;
  /** The collection that has the item. */
  readonly passage: Passage;
  readonly item: Task;
  readonly history: ItemHistory;
  readonly today: LocalDate;
  readonly moveGoals: readonly MoveGoal[];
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
}: ItemPageProps): JSX.Element {
  const t = useTranslations();
  const changes = usePassageChanges(goalId);
  const [{ item, history }, showDay] = useOptimistic(
    { item: saved, history: savedHistory },
    withDay,
  );
  const days = useHabitDays(goalId, item.taskNumber, today, (date, done) => {
    showDay({ date, done, today });
  });
  const { type: kind } = passage;
  const isHabit = kind === "habit";
  const { taskNumber } = item;
  const actions = { item, passage, changes };
  const number = taskNumber !== null && (
    <span className="text-muted">{t("passages.taskNumber", { number: taskNumber })}</span>
  );
  return (
    <PageWorkspace inset="padded">
      <Panel variant="feature">
        <Stack gap={4}>
          {isHabit && <HabitProgress habit={item} today={today} days={days} />}
          <div className="flex flex-wrap items-center gap-4">
            {/* The basis has room for the text that a check-off adds, so the actions stay in place. */}
            <div className="flex min-w-0 flex-1 basis-80 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {isHabit ? number : <TaskProgress {...actions}>{number}</TaskProgress>}
            </div>
            <ItemActions {...actions} goalId={goalId} moveGoals={moveGoals} />
          </div>
        </Stack>
      </Panel>
      <div className="grid grid-cols-1 items-start gap-4 lg:has-[>:nth-child(2)]:grid-cols-2">
        <ItemSchedule {...actions} />
        {isHabit && <ItemConsistency item={item} history={history} today={today} />}
      </div>
    </PageWorkspace>
  );
}

export { ItemPage };
