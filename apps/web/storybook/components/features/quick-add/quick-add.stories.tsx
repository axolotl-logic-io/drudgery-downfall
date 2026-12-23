import { fn } from "storybook/test";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import type { QuickAddGrimoire } from "@/domain/features/passages/quick-add.ts";
import preview from "../../../../.storybook/preview.tsx";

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

function saveQuickAdd(): Promise<{ readonly kind: "saved" }> {
  return Promise.resolve({ kind: "saved" });
}

const meta = preview.meta({
  component: QuickAdd,
  tags: ["autodocs"],
  args: {
    saveAction: fn(saveQuickAdd),
  },
});

export const ActiveGrimoires = meta.story({
  args: {
    loadAction: fn(() => Promise.resolve(GRIMOIRES)),
  },
});

export const NoGrimoires = meta.story({
  args: {
    loadAction: fn(async () => []),
  },
});

export const NoPassages = meta.story({
  args: {
    loadAction: fn(() =>
      Promise.resolve(
        GRIMOIRES.map((grimoire) => ({ ...grimoire, passages: [] })),
      ),
    ),
  },
});
