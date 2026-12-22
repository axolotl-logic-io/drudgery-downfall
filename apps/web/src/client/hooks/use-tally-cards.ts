"use client";

import { useOptimistic } from "react";
import {
  incrementTallyAction,
  setTallyDayAction,
} from "@/actions/tallies/tally-actions.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/hooks/use-grimoire-action.ts";
import type { GrimoireActionResult } from "@/shared/contracts/grimoire-action.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { TaskId } from "@/shared/domain/passages/task.ts";
import {
  type Tally,
  type TallyChange,
  type TallyChanges,
  type TallyGrimoire,
  withTallyChange,
} from "@/shared/domain/tallies/tally.ts";
import { TALLIES_COPY } from "@/shared/presentation/copy/tallies.ts";

// A tally list's counter card for a list item, with its quest's today and
// the changes it runs.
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
    return;
  }
  return withTallyChange(tallies, id, change);
}

function useTallyCards(
  questId: GrimoireId,
  tallies: TallyGrimoire | undefined,
  passageBusy: boolean,
): (item: Task) => TallyOf | undefined {
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    ({ id, change }: ShownChange): Promise<GrimoireActionResult> => {
      if (change.kind === "increment") {
        return incrementTallyAction({ questId, id, amount: change.amount });
      }
      return setTallyDayAction({
        questId,
        id,
        date: change.date,
        total: change.total,
      });
    },
  );
  const [shown, showChange] = useOptimistic(tallies, withChange);
  return function cardOf(item: Task): TallyOf | undefined {
    const tally = shown?.tallies.find((each) => each.id === item.id);
    if (shown === undefined || tally === undefined) {
      return;
    }
    const { today } = shown;
    function run(change: TallyChange, refused: () => void): void {
      report({});
      const request = { id: item.id, change };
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
      busy: busy || passageBusy,
      changes: {
        increment: (amount: string, refused: () => void): void => {
          run({ kind: "increment", amount }, refused);
        },
        setToday: (total: string, refused: () => void): void => {
          run({ kind: "set", date: today, total }, refused);
        },
      },
    };
  };
}

export type { TallyOf };
export { useTallyCards };
