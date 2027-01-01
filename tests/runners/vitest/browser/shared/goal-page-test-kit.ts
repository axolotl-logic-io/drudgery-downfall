import { vi } from "vitest";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { type GoalSection, readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import { FOX_GOAL } from "./goal-samples.ts";

type EssaySection = Extract<GoalSection, { kind: "essay" }>;

function mockGoalPage(section: GoalSection, goal: Goal = FOX_GOAL): void {
  vi.mocked(readGoalPage).mockResolvedValue({ goal, section });
}

function mockEssayPage(
  passage: Passage,
  content: Partial<EssaySection["essay"]>,
  goal?: Goal,
): void {
  mockGoalPage(
    {
      kind: "essay",
      passage: { ...passage, type: "essay" },
      moveGoals: [],
      essay: {
        wordGoal: null,
        workDays: [],
        today: "2026-11-18",
        nodes: [],
        citations: [],
        edited: [],
        days: [],
        notes: [],
        collections: [],
        ...content,
      },
    },
    goal,
  );
}

export { mockEssayPage, mockGoalPage };
