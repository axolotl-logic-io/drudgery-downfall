"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { Button } from "@/web/base/button.tsx";
import { useAction } from "@/web/shared/use-action.ts";

const POSTPONE = {
  next: "postponed",
  label: "goalStatus.postpone",
  saved: "goalStatus.postponed",
} as const;
const COMPLETE = {
  next: "completed",
  label: "goalStatus.complete",
  saved: "goalStatus.completed",
} as const;
const DELETE = {
  next: "deleted",
  label: "goalStatus.delete",
  saved: "goalStatus.deleted",
} as const;

/** What a goal's settings offer, besides the way back to being active. */
const STATUS_CHANGES = {
  active: [POSTPONE, COMPLETE, DELETE],
  postponed: [COMPLETE, DELETE],
  completed: [DELETE],
  deleted: [],
} as const;

const REACTIVATE = {
  postponed: { next: "active", label: "goalStatus.resume", saved: "goalStatus.resumed" },
  completed: { next: "active", label: "goalStatus.reopen", saved: "goalStatus.reopened" },
  deleted: { next: "active", label: "goalStatus.restore", saved: "goalStatus.restored" },
} as const;

type StatusChange =
  (typeof REACTIVATE)[keyof typeof REACTIVATE] | (typeof STATUS_CHANGES)[GoalStatus][number];

interface GoalStatusChanger {
  readonly busy: boolean;
  readonly changing: GoalStatus | undefined;
  readonly clearNotice: () => void;
  readonly change: (
    change: StatusChange,
    outcome: {
      readonly onSaved: () => void;
      readonly onProblem?: (problem: ShownProblem) => void;
    },
  ) => void;
}

function useGoalStatus(goalId: GoalId): GoalStatusChanger {
  const t = useTranslations();
  const [changing, setChanging] = useState<GoalStatus | undefined>();
  const { busy, start, clearNotice } = useAction(t("goalStatus.failed"));
  return {
    busy,
    changing: busy ? changing : undefined,
    clearNotice,
    change: ({ next, saved }, outcome): void => {
      setChanging(next);
      start(() => changeGoalStatusAction({ goalId, status: next }), {
        ...outcome,
        notice: t(saved),
      });
    },
  };
}

function GoalStatusButton({
  change,
  changing,
  disabled,
  onChange,
}: {
  readonly change: StatusChange;
  readonly changing: GoalStatus | undefined;
  readonly disabled: boolean;
  readonly onChange: (change: StatusChange) => void;
}): JSX.Element {
  const t = useTranslations();
  const { next, label } = change;
  const isBusy = changing === next;
  function select(): void {
    onChange(change);
  }
  return (
    <Button
      {...(next === "deleted" ? { variant: "link", tone: "danger" } : { variant: "secondary" })}
      busy={isBusy}
      disabled={disabled || (changing !== undefined && !isBusy)}
      onClick={select}
    >
      {t(label)}
    </Button>
  );
}

export type { StatusChange };
export { GoalStatusButton, REACTIVATE, STATUS_CHANGES, useGoalStatus };
