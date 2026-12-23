import type { QuickAddGrimoire } from "@/domain/features/quick-add/quick-add.ts";

// The grimoires Quick Add offers in its stories.
const GRIMOIRES: readonly QuickAddGrimoire[] = [
  {
    id: "55555555-5555-4555-8555-555555555501",
    name: "Life",
    sharing: { kind: "private" },
    passages: [
      {
        id: "55555555-5555-4555-8555-555555555511",
        name: "Tasks",
        type: "task",
      },
      {
        id: "55555555-5555-4555-8555-555555555512",
        name: "Ideas",
        type: "task",
      },
    ],
  },
  {
    id: "55555555-5555-4555-8555-555555555502",
    name: "Botanical Field Guide",
    sharing: { kind: "joined", owner: "Rowan Hale" },
    passages: [
      {
        id: "55555555-5555-4555-8555-555555555521",
        name: "Field Tasks",
        type: "task",
      },
      {
        id: "55555555-5555-4555-8555-555555555522",
        name: "Word Counts",
        type: "tally",
      },
    ],
  },
];

export { GRIMOIRES };
