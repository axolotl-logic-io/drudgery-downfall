import { type JSX, useState } from "react";
import preview from "#.storybook/preview.tsx";
import { HISTORY } from "#storybook/shared/goal-history.ts";
import { goalPartPage } from "#storybook/shared/goal-page.ts";
import { t } from "#tests/shared/site-text.ts";
import type { GoalHistory, HistoryChanges } from "@/domain/features/goals/goal-history.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { GoalHistoryPage } from "@/web/features/goals/goal-history-page.tsx";
import { withTallyChange } from "@/web/features/tallies/tally.ts";

/** Keeps each correction until the story reloads. */
function EditableHistory({ history: saved }: { readonly history: GoalHistory }): JSX.Element {
  const [history, setHistory] = useState(saved);
  const changes: HistoryChanges = {
    markHabit: (id, date, done) => {
      setHistory((shown) => ({
        ...shown,
        habits: shown.habits.map((record) =>
          record.habit.id === id ? withMark(record, { date, done }, shown.today) : record,
        ),
      }));
    },
    setTally: (id, date, total) => {
      setHistory((shown) => ({
        ...shown,
        ...withTallyChange(shown, id, { kind: "set", date, total }),
      }));
    },
    finishOn: (id, finishedOn) => {
      setHistory((shown) => ({
        ...shown,
        finished: shown.finished.map((task) => (task.id === id ? { ...task, finishedOn } : task)),
      }));
    },
    putBack: (id) => {
      setHistory((shown) => ({
        ...shown,
        finished: shown.finished.filter((task) => task.id !== id),
      }));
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
