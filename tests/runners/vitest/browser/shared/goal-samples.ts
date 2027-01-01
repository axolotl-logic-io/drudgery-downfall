import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";

const FOX_GOAL: Goal = {
  id: sampleGoalId("6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
  name: "Low-poly fox",
  motivation: "Learn to model animals.",
  createdAt: new Date("2026-10-09T12:00:00Z"),
  status: "active",
  sharing: { kind: "private" },
};

export { FOX_GOAL };
