import { LABEL_ID } from "@/domain/features/passages/label.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";

const GOALS: readonly QuickAddGoal[] = [
  {
    id: GOAL_ID.parse("55555555-5555-4555-8555-555555555501"),
    name: "Life",
    sharing: { kind: "private" },
    passages: [
      {
        id: PASSAGE_ID.parse("55555555-5555-4555-8555-555555555511"),
        name: null,
        type: "task",
      },
      {
        id: PASSAGE_ID.parse("55555555-5555-4555-8555-555555555512"),
        name: null,
        type: "habit",
      },
    ],
    labels: [
      {
        id: LABEL_ID.parse("55555555-5555-4555-8555-555555555531"),
        name: "Errands",
        position: 0,
      },
    ],
  },
  {
    id: GOAL_ID.parse("55555555-5555-4555-8555-555555555502"),
    name: "Botanical Field Guide",
    sharing: { kind: "joined", owner: "Rowan Hale" },
    passages: [
      {
        id: PASSAGE_ID.parse("55555555-5555-4555-8555-555555555521"),
        name: null,
        type: "task",
      },
      {
        id: PASSAGE_ID.parse("55555555-5555-4555-8555-555555555522"),
        name: null,
        type: "tally",
      },
    ],
    labels: [],
  },
];

export { GOALS };
