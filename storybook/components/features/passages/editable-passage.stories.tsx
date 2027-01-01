import type { Route } from "next";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  HABITS,
  MOVE_GOALS,
  RECURRING_TASK,
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
  TODAY,
} from "#storybook/shared/passages.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { PASSAGE_ID, type Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";

const TALLIES_PASSAGE: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000313"),
  name: null,
  type: "tally",
});

const CONTENTS: readonly Task[] = [
  ...TASK_PASSAGE_TASKS,
  sampleTask({
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000334"),
    text: "Verify citation page numbers for chapter one",
    taskNumber: 5,
    checkedOff: true,
  }),
];

const TALLIES: TallyGoal = {
  today: TODAY,
  tallies: [
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000351"),
      passageId: TALLIES_PASSAGE.id,
      text: "Draft words",
      sum: "4280",
      days: [
        { date: "2026-04-06", total: "450" },
        { date: "2026-04-07", total: "620" },
        { date: "2026-04-08", total: "0" },
        { date: "2026-04-09", total: "810" },
        { date: "2026-04-10", total: "740" },
        { date: "2026-04-11", total: "920" },
        { date: TODAY, total: "740" },
      ],
    },
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000352"),
      passageId: TALLIES_PASSAGE.id,
      text: "Annotated pages",
      sum: "34",
      days: [
        { date: "2026-04-06", total: "5" },
        { date: "2026-04-07", total: "4" },
        { date: "2026-04-08", total: "6" },
        { date: "2026-04-09", total: "0" },
        { date: "2026-04-10", total: "8" },
        { date: "2026-04-11", total: "5" },
        { date: TODAY, total: "6" },
      ],
    },
  ],
};

const TALLY_TASKS: readonly Task[] = TALLIES.tallies.map(({ id, text }) =>
  sampleTask({ id, text }),
);

const PINNED_HREF: Route = `/goals/${THESIS_ID}/${TASKS.id}`;

const meta = preview.meta({
  component: EditablePassage,
  parameters: {
    layout: "padded",
  },
});

export const Tasks = meta.story({
  args: {
    view: "page",
    goalId: THESIS_ID,
    passage: TASKS,
    contents: CONTENTS,
    moveGoals: MOVE_GOALS,
  },
});

export const Habits = meta.story({
  args: {
    view: "page",
    goalId: THESIS_ID,
    passage: HABITS,
    contents: [RECURRING_TASK],
    moveGoals: MOVE_GOALS,
  },
});

export const Tallies = meta.story({
  args: {
    view: "page",
    goalId: THESIS_ID,
    passage: TALLIES_PASSAGE,
    contents: TALLY_TASKS,
    moveGoals: MOVE_GOALS,
    tallies: TALLIES,
  },
});

export const PinnedCard = meta.story({
  args: {
    view: "pinned",
    goalId: THESIS_ID,
    passage: TASKS,
    contents: CONTENTS,
    moveGoals: MOVE_GOALS,
    href: PINNED_HREF,
    onPin: fn(),
  },
});

export const Empty = meta.story({
  args: {
    view: "page",
    goalId: THESIS_ID,
    passage: TASKS,
    contents: [],
    moveGoals: MOVE_GOALS,
  },
});
