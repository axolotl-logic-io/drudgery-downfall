import { useTranslations } from "next-intl";
import type { JSX } from "react";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { Button } from "@/web/base/button.tsx";
import { NewGoalDialog } from "@/web/features/goals/new-goal-dialog.tsx";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";

/** Starts a goal, or adds a subgoal to one that the user has. */
function AddButtons({ active }: { readonly active: number }): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-wrap gap-3">
      <NewGoalDialog
        active={active}
        trigger={
          <Button variant="secondary" icon="plus">
            {t("newGoal.open")}
          </Button>
        }
      />
      {active > 0 && (
        <QuickAdd
          className=""
          label={t("home.addTask")}
          loadAction={listQuickAddGoalsAction}
          saveAction={saveQuickAddAction}
          variant="secondary"
        />
      )}
    </div>
  );
}

export { AddButtons };
