import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";

const STRETCH = "Stretch for ten minutes";
const SKETCH = "Sketch the fox from three angles, ears first, then the tail";
const STREAK_PASSAGE_ID = PASSAGE_ID.parse(
  "a0c7c952-9f82-4640-9584-45e01b0c2513",
);
const STREAK_PASSAGE = samplePassage({ id: STREAK_PASSAGE_ID, name: "Tasks" });
const STRETCH_ID = TASK_ID.parse("5d0f43d4-4b0c-4cb5-9d5c-3a8f3e1c0b21");
const SKETCH_ID = TASK_ID.parse("8b2e6f1a-0c4d-4e3b-9a7f-1d2c3b4a5e6f");

const STREAK_GRIMOIRE = {
  grimoire: {
    id: sampleGrimoireId("6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
    name: "Morning practice",
  },
  history: {
    today: "2026-11-24",
    timeZone: "UTC",
    checkOffs: [
      {
        number: 1,
        dates: [
          "2026-11-18",
          "2026-11-19",
          "2026-11-21",
          "2026-11-22",
          "2026-11-23",
        ],
        earlierStreak: 0,
      },
      {
        number: 2,
        dates: ["2026-11-19", "2026-11-22"],
        earlierStreak: 0,
      },
    ],
  },
  tasks: [
    {
      id: STRETCH_ID,
      number: 1,
      text: STRETCH,
      cadence: "daily",
      done: true,
      createdAt: new Date("2026-11-01T09:00:00Z"),
      recurringSince: new Date("2026-11-01T09:00:00Z"),
      passage: STREAK_PASSAGE,
    },
    {
      id: SKETCH_ID,
      number: 2,
      text: SKETCH,
      cadence: "daily",
      done: false,
      createdAt: new Date("2026-11-19T09:00:00Z"),
      recurringSince: new Date("2026-11-19T09:00:00Z"),
      passage: STREAK_PASSAGE,
    },
  ],
} as const;

const FERN = {
  ...sampleTask({
    id: TASK_ID.parse("c3f7a2d4-6e1b-4a59-8d0c-7b9e2f4a6c81"),
    text: "Repot the fern",
  }),
  taskNumber: 3,
  passage: STREAK_PASSAGE,
  grimoire: STREAK_GRIMOIRE.grimoire,
} as const;

export {
  FERN,
  SKETCH,
  SKETCH_ID,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE,
  STREAK_PASSAGE_ID,
  STRETCH,
};
