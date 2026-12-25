"use client";

import { type JSX, useOptimistic } from "react";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { EmptyText } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { HomeTaskAdd } from "@/components/features/passages/home-task-add.tsx";
import { CadenceSection } from "@/components/features/streaks/cadence-section.tsx";
import type { Mark } from "@/components/features/streaks/mark.ts";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { useBrowserToday } from "@/hooks/features/home/use-browser-today.ts";
import { usePassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";

function marked(
  grimoires: readonly StreakGrimoire[],
  change: Mark,
): readonly StreakGrimoire[] {
  return grimoires.map((each) => {
    if (each.grimoire.id !== change.grimoireId) {
      return each;
    }
    return { ...each, ...withMark(each.history, each.tasks, change) };
  });
}

// The streaks of the user's recurring tasks across their active grimoires: a
// table of the last seven periods for each cadence that has a task, and a
// button for adding a recurring task to a chosen Tasks passage. Checking a
// square in its grimoire's current period checks off the task. In an earlier
// period, the square adds or takes back that period's check-off.
function RecurringTasks({
  grimoires,
  taskPassages,
}: {
  readonly grimoires: readonly StreakGrimoire[];
  readonly taskPassages: StreakTaskPassages;
}): JSX.Element {
  const [shown, showMark] = useOptimistic(grimoires, marked);
  const today = useBrowserToday();
  // Today, in the browser's time zone, is known once hydrated.
  const settling = useSettling();
  const { start } = useGrimoireAction(
    markTaskPeriodAction,
    HOME_COPY.markFailed,
  );
  const changes = usePassageChangeAction();
  const { report } = changes;
  function onMark(change: Mark): void {
    const savedStatus: string = change.done
      ? PASSAGES_COPY.checkedOff
      : PASSAGES_COPY.unchecked;
    start(change, {
      savedStatus,
      show: () => {
        showMark(change);
      },
      report,
    });
  }

  const hasTasks = shown.some(({ tasks }) => tasks.length > 0);
  return (
    <Stack gap={1} className="@container" data-settling={settling}>
      {!hasTasks && (
        <div className="py-2 ps-3">
          <EmptyText>
            {HOME_COPY.noTasks(taskPassages.choices.length > 0)}
          </EmptyText>
        </div>
      )}
      {hasTasks && (
        <div>
          {CADENCES.map((cadence) => (
            <CadenceSection
              cadence={cadence}
              grimoires={shown}
              key={cadence}
              onMark={onMark}
              today={today}
            />
          ))}
        </div>
      )}
      <HomeTaskAdd action={changes} passages={taskPassages} />
    </Stack>
  );
}

export { RecurringTasks };
