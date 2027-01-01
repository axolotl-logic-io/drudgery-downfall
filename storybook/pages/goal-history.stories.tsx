import { type JSX, useReducer } from "react";
import preview from "#.storybook/preview.tsx";
import { HISTORY } from "#storybook/shared/goal-history.ts";
import { goalPartPage } from "#storybook/shared/goal-page.ts";
import { t } from "#tests/shared/site-text.ts";
import type { GoalHistory, HistoryChanges } from "@/domain/features/goals/goal-history.ts";
import { GoalHistoryPage } from "@/web/features/goals/goal-history-page.tsx";
import { markChange, withHistoryChange } from "@/web/features/goals/history-change.ts";

/** Keeps each correction until the story reloads. */
function EditableHistory({ history: saved }: { readonly history: GoalHistory }): JSX.Element {
  const [history, change] = useReducer(withHistoryChange, saved);
  const changes: HistoryChanges = {
    markHabit: (id, date, done) => {
      const record = history.habits.find(({ habit }) => habit.id === id);
      if (record !== undefined) {
        change(markChange(record, date, done));
      }
    },
    setTally: (id, date, total) => {
      change({ kind: "tally", id, date, total });
    },
    finishOn: (id, date) => {
      change({ kind: "finish", id, date });
    },
    putBack: (id) => {
      change({ kind: "put-back", id });
    },
  };
  return <GoalHistoryPage history={history} changes={changes} />;
}

const meta = preview.meta({
  component: EditableHistory,
  decorators: [goalPartPage(t("goalHistory.title"))],
  parameters: { layout: "fullscreen" },
  args: { history: HISTORY },
});

export const History = meta.story();

export const Empty = meta.story({
  args: { history: { ...HISTORY, habits: [], tallies: [], writing: [], finished: [] } },
});
