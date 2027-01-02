import { useTranslations } from "next-intl";
import type { JSX } from "react";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { Button } from "@/web/base/button.tsx";
import { NewGoalDialog } from "@/web/features/goals/new-goal-dialog.tsx";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";

/** Side by side, the buttons share the row. */
const IN_ROW = "@max-home-columns:flex-1 @max-home-columns:px-2";

/** Adds a subgoal to a goal that the user has, or starts a goal. */
function AddButtons({ active }: { readonly active: number }): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-row-reverse gap-2.5 @home-columns:flex-col">
      {active > 0 && (
        <QuickAdd
          className={IN_ROW}
          label={t("home.addTask")}
          loadAction={listQuickAddGoalsAction}
          saveAction={saveQuickAddAction}
        />
      )}
      <NewGoalDialog
        active={active}
        trigger={
          <Button className={IN_ROW} variant="secondary" icon="plus">
            {t("newGoal.open")}
          </Button>
        }
      />
    </div>
  );
}

export { AddButtons };
