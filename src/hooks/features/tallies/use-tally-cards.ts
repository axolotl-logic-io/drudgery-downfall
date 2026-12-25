"use client";

import { useOptimistic } from "react";
import {
  incrementTallyAction,
  setTallyDayAction,
} from "@/actions/features/tallies/tally-actions.ts";
import { withTallyChange } from "@/components/features/tallies/tally.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type {
  Tally,
  TallyChange,
  TallyGrimoire,
} from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/features/grimoires/use-grimoire-action.ts";

// Changes to a tally, as its passage runs them. Each shows at once, and refused
// runs when the server refuses it.
interface TallyChanges {
  readonly increment: (amount: string, refused?: () => void) => void;
  readonly setToday: (total: string, refused?: () => void) => void;
}

// A tally passage's counter card for a task, with its grimoire's today and the
// changes it runs.
interface TallyOf {
  readonly tally: Tally;
  readonly today: TallyGrimoire["today"];
  readonly changes: TallyChanges;
  readonly busy: boolean;
}

// A tally's change, shown on its card before the server saves it.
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
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    ({ id, change }: ShownChange): Promise<ActionResult> => {
      if (change.kind === "increment") {
        return incrementTallyAction({ grimoireId, id, amount: change.amount });
      }
      return setTallyDayAction({
        grimoireId,
        id,
        date: change.date,
        total: change.total,
      });
    },
    TALLIES_COPY.saveFailed,
  );
  const [shown, showChange] = useOptimistic(tallies, withChange);
  return function cardOf(task: Task): TallyOf | undefined {
    const tally = shown?.tallies.find((each) => each.id === task.id);
    if (shown === undefined || tally === undefined) {
      return undefined;
    }
    const { today } = shown;
    function run(change: TallyChange, refused?: () => void): void {
      report({});
      const request = { id: task.id, change };
      start(request, {
        savedStatus: TALLIES_COPY.saved,
        show: (): void => {
          showChange(request);
        },
        refused,
        report,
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
