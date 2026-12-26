"use client";

import { useTranslations } from "next-intl";
import { useOptimistic } from "react";
import {
  incrementTallyAction,
  setTallyDayAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import {
  type Feedback,
  useGrimoireAction,
} from "@/client/features/grimoires/use-grimoire-action.ts";
import { withTallyChange } from "@/client/features/tallies/tally.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type {
  SavedTallyDay,
  Tally,
  TallyChange,
  TallyGrimoire,
} from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface TallyChanges {
  readonly increment: (amount: string, refused?: () => void) => void;
  readonly setToday: (total: string, refused?: () => void) => void;
}

interface TallyOf {
  readonly tally: Tally;
  readonly today: TallyGrimoire["today"];
  readonly changes: TallyChanges;
  readonly busy: boolean;
}

interface ShownChange {
  readonly id: TaskId;
  readonly change: TallyChange;
}

function withChange(
  tallies: TallyGrimoire | undefined,
  { id, change }: ShownChange,
): TallyGrimoire | undefined {
  if (tallies === undefined) {
    return undefined;
  }
  return withTallyChange(tallies, id, change);
}

function useTallyCards(
  grimoireId: GrimoireId,
  tallies: TallyGrimoire | undefined,
  isPassageBusy: boolean,
): (task: Task) => TallyOf | undefined {
  const t = useTranslations();
  const notify = useNotification();
  const {
    start,
    run: save,
    busy,
  } = useGrimoireAction(
    ({ id, change }: ShownChange): Promise<ActionResult<SavedTallyDay>> => {
      if (change.kind === "increment") {
        return incrementTallyAction({ grimoireId, id, amount: change.amount });
      }
      if (change.kind === "undo-increment") {
        return undoIncrementAction({
          grimoireId,
          id,
          date: change.date,
          amount: change.amount,
        });
      }
      return setTallyDayAction({
        grimoireId,
        id,
        date: change.date,
        total: change.total,
      });
    },
    t("tallies.saveFailed"),
  );
  const [shown, showChange] = useOptimistic(tallies, withChange);
  function report({ status, problem }: Feedback<SavedTallyDay>): void {
    notify(problem ?? status, { error: problem !== undefined });
  }
  function reportWithUndo(
    { id, change }: ShownChange,
    feedback: Feedback<SavedTallyDay>,
  ): void {
    const { status, saved } = feedback;
    if (change.kind !== "increment" || saved === undefined) {
      report(feedback);
      return;
    }
    const { amount } = change;
    // The notification can stay open past midnight, so Undo names the day that
    // the server counted on.
    const undo: ShownChange = {
      id,
      change: { kind: "undo-increment", date: saved.date, amount },
    };
    notify(status, {
      action: {
        label: t("passages.undo"),
        run: (): Promise<boolean> =>
          save(undo, {
            savedStatus: t("passages.undoneChange"),
            show: (): void => {
              showChange(undo);
            },
            report,
            reportsLate: true,
          }),
      },
    });
  }
  return function cardOf(task: Task): TallyOf | undefined {
    const tally = shown?.tallies.find((each) => each.id === task.id);
    if (shown === undefined || tally === undefined) {
      return undefined;
    }
    const { today } = shown;
    function run(change: TallyChange, refused?: () => void): void {
      report({});
      const request: ShownChange = { id: task.id, change };
      start(request, {
        savedStatus: t("tallies.saved"),
        show: (): void => {
          showChange(request);
        },
        refused,
        report: (feedback: Feedback<SavedTallyDay>): void => {
          reportWithUndo(request, feedback);
        },
      });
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
