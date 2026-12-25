"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { EmptyText } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { HomeTaskAdd } from "@/components/features/passages/home-task-add.tsx";
import { CadenceSection } from "@/components/features/streaks/cadence-section.tsx";
import type { Mark } from "@/components/features/streaks/mark.ts";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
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

function RecurringTasks({
  grimoires,
  taskPassages,
}: {
  readonly grimoires: readonly StreakGrimoire[];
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
    const savedStatus: string = change.done
      ? t("passages.checkedOff")
      : t("passages.unchecked");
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
