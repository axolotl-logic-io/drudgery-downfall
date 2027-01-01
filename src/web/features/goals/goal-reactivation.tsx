"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { Button } from "@/web/base/button.tsx";
import { REACTIVATE } from "@/web/features/goals/goal-status-changes.ts";
import { useAction } from "@/web/shared/use-action.ts";

/** Makes a goal active again. The button goes away once it has. */
function GoalReactivation({
  goalId,
  status,
}: {
  readonly goalId: GoalId;
  readonly status: Exclude<GoalStatus, "active">;
}): JSX.Element {
  const t = useTranslations();
  const { busy, start } = useAction(t("goalStatus.failed"));
  const { next, label, saved } = REACTIVATE[status];
  return (
    <Button
      variant="secondary"
      busy={busy}
      onClick={(): void => {
        start(() => changeGoalStatusAction({ goalId, status: next }), {
          notice: { message: t(saved), focus: true },
        });
      }}
    >
      {t(label)}
    </Button>
  );
}

export { GoalReactivation };
