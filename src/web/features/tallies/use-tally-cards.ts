"use client";

import { useTranslations } from "next-intl";
import { useOptimistic } from "react";
import {
  incrementTallyAction,
  setTallyDayAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type {
  SavedTallyDay,
  Tally,
  TallyChange,
  TallyGoal,
} from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { withTallyChange } from "@/web/features/tallies/tally.ts";
import { type ActionNotice, useAction } from "@/web/shared/use-action.ts";

interface TallyChanges {
  readonly increment: (amount: string, refused?: () => void) => void;
  readonly setToday: (total: string, refused?: () => void) => void;
}

interface TallyOf {
  readonly tally: Tally;
  readonly today: TallyGoal["today"];
  readonly changes: TallyChanges;
  readonly busy: boolean;
}

interface ShownChange {
  readonly id: TaskId;
  readonly change: TallyChange;
}

function withChange(
  tallies: TallyGoal | undefined,
  { id, change }: ShownChange,
): TallyGoal | undefined {
  if (tallies === undefined) {
    return undefined;
  }
  return withTallyChange(tallies, id, change);
}

function saveChange(
  goalId: GoalId,
  { id, change }: ShownChange,
): Promise<ActionResult<SavedTallyDay>> {
  if (change.kind === "increment") {
    return incrementTallyAction({ goalId, id, amount: change.amount });
  }
  if (change.kind === "undo-increment") {
    return undoIncrementAction({ goalId, id, date: change.date, amount: change.amount });
  }
  return setTallyDayAction({ goalId, id, date: change.date, total: change.total });
}

function useTallyCards(
  goalId: GoalId,
  tallies: TallyGoal | undefined,
  isPassageBusy: boolean,
): (task: Task) => TallyOf | undefined {
  const t = useTranslations();
  const { run: send, busy } = useAction(t("tallies.saveFailed"));
  const [shown, showChange] = useOptimistic(tallies, withChange);
  function didSave(
    request: ShownChange,
    notice: (saved: SavedTallyDay) => ActionNotice,
  ): Promise<boolean> {
    return send(() => saveChange(goalId, request), {
      show: () => {
        showChange(request);
      },
      notice,
    });
  }
  function savedNotice({ id, change }: ShownChange, { date }: SavedTallyDay): ActionNotice {
    const message = t("tallies.saved");
    if (change.kind !== "increment") {
      return { message };
    }
    // The notification can stay open past midnight, so Undo names the day that
    // the server counted on.
    const undo: ShownChange = {
      id,
      change: { kind: "undo-increment", date, amount: change.amount },
    };
    return {
      message,
      undo: (): Promise<boolean> =>
        didSave(undo, (): ActionNotice => ({ message: t("passages.undoneChange") })),
    };
  }
  async function saveOr(request: ShownChange, refused?: () => void): Promise<void> {
    if (!(await didSave(request, (saved) => savedNotice(request, saved)))) {
      refused?.();
    }
  }
  return function cardOf(task: Task): TallyOf | undefined {
    const tally = shown?.tallies.find((each) => each.id === task.id);
    if (shown === undefined || tally === undefined) {
      return undefined;
    }
    const { today } = shown;
    function run(change: TallyChange, refused?: () => void): void {
      reportAsyncEventFailure(saveOr({ id: task.id, change }, refused));
    }
    return {
      tally,
      today,
      busy: busy || isPassageBusy,
      changes: {
        increment: (amount: string, refused?: () => void): void => {
          run({ kind: "increment", amount }, refused);
        },
        setToday: (total: string, refused?: () => void): void => {
          run({ kind: "set", date: today, total }, refused);
        },
      },
    };
  };
}

export type { TallyChanges, TallyOf };
export { useTallyCards };
