import preview from "#.storybook/preview.tsx";
import { itemPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { HABIT, HABITS, LIFE, TASK, TASKS, THESIS, TODAY } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task as Item } from "@/domain/features/passages/task.ts";
import { GoalPage, type GoalPageSection } from "@/web/features/goals/goal-page.tsx";

function itemSection(
  passage: Passage,
  item: Item,
  history: Partial<ItemHistory> = {},
): GoalPageSection {
  return {
    kind: "item",
    passage,
    item,
    history: { since: "2026-11-02", checkOffs: [], ...history },
    today: TODAY,
    moveGoals: [THESIS, LIFE],
  };
}

const meta = preview.meta({
  component: GoalPage,
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: itemSection(TASKS, TASK),
    zoteroOutcome: undefined,
  },
});

export const Task = meta.story({ decorators: [itemPage(TASK)] });

export const Habit = meta.story({
  decorators: [itemPage(HABIT)],
  args: {
    section: itemSection(HABITS, HABIT, {
      checkOffs: [
        { date: "2026-12-02", times: 1 },
        { date: "2026-12-04", times: 2 },
        { date: "2026-12-07", times: 1 },
        { date: "2026-12-09", times: 1 },
        { date: "2026-12-11", times: 1 },
        { date: "2026-12-16", times: 1 },
        { date: "2026-12-18", times: 1 },
      ],
    }),
  },
});
