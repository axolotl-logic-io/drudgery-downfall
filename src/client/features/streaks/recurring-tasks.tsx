"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { EmptyText } from "@/client/base/form-message.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { useGrimoireAction } from "@/client/features/grimoires/use-grimoire-action.ts";
import { useBrowserToday } from "@/client/features/home/use-browser-today.ts";
import { HomeTaskAdd } from "@/client/features/passages/home-task-add.tsx";
import { usePassageChangeAction } from "@/client/features/passages/use-passage-changes.ts";
import { CadenceSection } from "@/client/features/streaks/cadence-section.tsx";
import type { Mark } from "@/client/features/streaks/mark.ts";
import { useSettling } from "@/client/shared/use-hydrated.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";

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

function RecurringTasks({
  grimoires,
  order,
  taskPassages,
}: {
  readonly grimoires: readonly StreakGrimoire[];
  readonly order: readonly TaskId[];
  readonly taskPassages: StreakTaskPassages;
}): JSX.Element {
  const t = useTranslations();
  const [shown, showMark] = useOptimistic(grimoires, marked);
  const today = useBrowserToday();
  const settling = useSettling();
  const { start } = useGrimoireAction(
    markTaskPeriodAction,
    t("home.markFailed"),
  );
  const changes = usePassageChangeAction();
  const { report } = changes;
  function onMark(change: Mark): void {
    start(change, {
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
            {taskPassages.choices.length > 0
              ? t("home.noTasks", { button: t("home.addTask") })
              : t("home.noTaskPassages", {
                  tasks: t("passages.kinds.task"),
                  page: t("grimoiresPage.name"),
                  newGrimoire: t("newGrimoire.open"),
                  newPassage: t("grimoireOverview.allPassages.newPassage"),
                })}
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
              order={order}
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
