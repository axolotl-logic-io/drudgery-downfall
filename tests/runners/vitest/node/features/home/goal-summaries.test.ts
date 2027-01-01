import { expect, test } from "vitest";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  EMPTY_HOME,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import { goalSummaries } from "@/rules/features/home/goal-summaries.ts";

test("a goal's active days are the last seven days on which any of its items has activity", () => {
  const [thesis, garden, stretch, rivers] = [
    sampleGoalId(),
    sampleGoalId(),
    sampleTaskId(),
    samplePassageId(),
  ];
  const home = {
    ...EMPTY_HOME,
    goals: [
      sampleHomeGoal({ id: thesis, name: "Thesis", motivation: "To finish my degree" }),
      sampleHomeGoal({ id: garden, name: "Garden" }),
    ],
    tasks: [
      sampleHomeTask({
        goalId: thesis,
        id: stretch,
        text: "Stretch",
        passage: { id: samplePassageId(), name: null, type: "habit" },
      }),
    ],
    parts: [sampleHomePart({ goalId: thesis, id: rivers, name: "Rivers", type: "essay" })],
    records: [sampleRecord(stretch, "x......x"), sampleRecord(rivers, "xx...2.x")],
  };

  expect(goalSummaries(home)).toStrictEqual([
    { id: thesis, name: "Thesis", motivation: "To finish my degree", activeDays: 3 },
    { id: garden, name: "Garden", motivation: null, activeDays: 0 },
  ]);
});
