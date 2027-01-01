import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import type { GoalPin } from "@/domain/features/goals/goal-pin.ts";
import type { GoalSearch } from "@/domain/features/goals/goal-search.ts";
import { PASSAGE_ID, type Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { GoalFolio } from "@/shared/features/goals/goals-view.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { LABELLED_TASK, LIFE_ID, SECTION_TWO, TASKS, THESIS_ID } from "./passages.ts";

const LIFE_TASKS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000711"),
  name: null,
});

const MATCH_TASK_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000721");

const THESIS_CONTENTS: readonly Task[] = [
  sampleTask({
    id: MATCH_TASK_ID,
    text: "Revise chapter two introduction argument",
    taskNumber: 1,
  }),
  LABELLED_TASK,
];

const LIFE_CONTENTS: readonly Task[] = [
  sampleTask({
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000723"),
    text: "Renew library card",
    taskNumber: 1,
  }),
];

const THESIS_TASKS_SUMMARY: PassageSummary = {
  passage: TASKS,
  content: { kind: "list", contents: THESIS_CONTENTS },
  href: goalPath(THESIS_ID, TASKS.id),
};

const FOLIOS: readonly GoalFolio[] = [
  {
    id: LIFE_ID,
    passages: [
      {
        passage: LIFE_TASKS,
        content: { kind: "list", contents: LIFE_CONTENTS },
        href: goalPath(LIFE_ID, LIFE_TASKS.id),
      },
    ],
    defaultPassages: [LIFE_TASKS.id],
    tallies: undefined,
    labels: [],
  },
  {
    id: THESIS_ID,
    passages: [THESIS_TASKS_SUMMARY],
    defaultPassages: [TASKS.id],
    tallies: undefined,
    labels: [SECTION_TWO],
  },
];

const GOAL_PINS: readonly GoalPin[] = [
  { id: LIFE_ID, row: 0, shownPassageIds: null },
  { id: THESIS_ID, row: 0, shownPassageIds: null },
];

const FOUND: GoalSearch = {
  goals: [],
  passages: [
    {
      goal: {
        id: THESIS_ID,
        name: "Thesis",
        status: "active",
        sharing: { kind: "shared" },
      },
      passage: TASKS,
      matches: [MATCH_TASK_ID],
      contents: THESIS_CONTENTS,
      tallies: undefined,
      moveGoals: [],
    },
  ],
};

export { FOLIOS, FOUND, GOAL_PINS };
