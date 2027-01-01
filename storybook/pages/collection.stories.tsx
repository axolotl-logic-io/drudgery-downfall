import preview from "#.storybook/preview.tsx";
import { passagePage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL, THESIS_TALLIES } from "#storybook/shared/goals.ts";
import {
  DONE_TASK,
  HABIT,
  HABITS,
  LIFE,
  SOURCES,
  TALLIES,
  TALLY_TASK,
  TASK,
  TASKS,
  THESIS,
} from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { ZOTERO_LIST } from "#storybook/shared/zotero.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { GoalPage, type GoalPageSection } from "@/web/features/goals/goal-page.tsx";

function list(passage: Passage, ...contents: readonly Task[]): GoalPageSection {
  return { kind: "list", passage, contents, moveGoals: [THESIS, LIFE], tallies: THESIS_TALLIES };
}

const meta = preview.meta({
  component: GoalPage,
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: list(TASKS, TASK, DONE_TASK),
    zoteroOutcome: undefined,
  },
});

export const Tasks = meta.story({ decorators: [passagePage(TASKS)] });

export const Habits = meta.story({
  decorators: [passagePage(HABITS)],
  args: { section: list(HABITS, HABIT) },
});

export const Tallies = meta.story({
  decorators: [passagePage(TALLIES)],
  args: { section: list(TALLIES, TALLY_TASK) },
});

export const Empty = meta.story({
  decorators: [passagePage(TASKS)],
  args: { section: list(TASKS) },
});

export const Zotero = meta.story({
  decorators: [passagePage(SOURCES)],
  args: {
    section: { kind: "zotero", passage: SOURCES, zotero: ZOTERO_LIST, moveGoals: [THESIS, LIFE] },
  },
});
