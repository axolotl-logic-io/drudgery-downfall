import { sampleTask } from "#tests/shared/passage-test-kit.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { outlineSummary } from "@/shared/features/essays/outline.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { mockGoalPage } from "./goal-page-test-kit.ts";
import { FOX_GOAL } from "./goal-samples.ts";
import {
  HABIT_GOALS,
  STREAK_HOME,
  STREAK_PASSAGE,
  TASKS_PASSAGE,
  TODAY,
} from "./streak-goal-samples.ts";

const ADDED = new Date("2026-11-20T09:00:00Z");
let lastTaskNumber: number = STREAK_HOME.tasks.length;

function task(id: string, text: string, isCheckedOff = false): Task {
  lastTaskNumber += 1;
  return sampleTask({
    id: TASK_ID.parse(id),
    text,
    taskNumber: lastTaskNumber,
    checkedOff: isCheckedOff,
    createdAt: ADDED,
  });
}

const FIRST_TASK = task("e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b51", "Book the conversation class");
const SECOND_TASK = task(
  "e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b52",
  "Write a postcard to Lucía about the market, the rain and the long bus ride home",
);
const THIRD_TASK = task("e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b53", "Learn the subjunctive");
const FOURTH_TASK = task("e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b54", "Watch a film without subtitles");
const DONE_TASK = task("e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b55", "Buy a dictionary", true);

const RECURRING_TASKS: readonly Task[] = HABIT_GOALS.flatMap(({ habits }) =>
  habits.map(({ habit }) => habit),
);

const TASKS_SHOWN: readonly Task[] = [FIRST_TASK, SECOND_TASK, THIRD_TASK, FOURTH_TASK, DONE_TASK];

interface OverviewPassages {
  readonly passages: readonly {
    readonly passage: Passage;
    readonly contents: readonly Task[];
  }[];
}

const TASKS_AND_HABITS: OverviewPassages = {
  passages: [
    { passage: TASKS_PASSAGE, contents: TASKS_SHOWN },
    { passage: STREAK_PASSAGE, contents: RECURRING_TASKS },
  ],
};

function mockGoalOverview(
  { passages }: OverviewPassages = TASKS_AND_HABITS,
  goal = FOX_GOAL,
): void {
  mockGoalPage(
    {
      kind: "contents",
      folio: {
        passages: passages.map(
          ({ passage, contents }): PassageSummary => ({
            passage,
            content:
              passage.type === "essay"
                ? { kind: "essay", essay: outlineSummary([]) }
                : { kind: "list", contents },
            href: passage.type === "essay" ? goalPath(goal.id, passage.id) : goalPath(goal.id),
          }),
        ),
        tallies: undefined,
      },
      habits: {
        goal: { id: goal.id, name: goal.name },
        today: TODAY,
        habits: passages.some(({ passage }) => passage.type === "habit")
          ? HABIT_GOALS.flatMap(({ habits }) => habits)
          : [],
      },
      moveGoals: [],
    },
    goal,
  );
}

export { DONE_TASK, mockGoalOverview };
