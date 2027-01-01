"use client";

import type { JSX } from "react";
import type {
  GoalHistory as GoalHistoryData,
  HistoryChanges,
} from "@/domain/features/goals/goal-history.ts";
import { GoalHistoryPage } from "@/web/features/goals/goal-history-page.tsx";

function ignore(): void {
  // The save actions come next.
}

const CHANGES: HistoryChanges = {
  markHabit: ignore,
  setTally: ignore,
  finishOn: ignore,
  putBack: ignore,
};

function GoalHistory({ history }: { readonly history: GoalHistoryData }): JSX.Element {
  return <GoalHistoryPage history={history} changes={CHANGES} />;
}

export { GoalHistory };
