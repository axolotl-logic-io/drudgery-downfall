import { fn } from "storybook/test";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import type { QuickAddGrimoire } from "@/shared/domain/passages/quick-add.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import preview from "../../../../.storybook/preview.tsx";

const TODAY: LocalDate = "2026-12-19";

const GRIMOIRES: readonly QuickAddGrimoire[] = [
  {
    id: "55555555-5555-4555-8555-555555555501",
    name: "Life",
    sharing: { kind: "private" },
    today: TODAY,
    passages: [
      {
        id: "55555555-5555-4555-8555-555555555511",
        name: "Tasks",
        type: "task",
      },
      {
        id: "55555555-5555-4555-8555-555555555512",
        name: "Ideas",
        type: "plain",
      },
      {
        id: "55555555-5555-4555-8555-555555555513",
        name: "Prophecies",
        type: "date",
      },
    ],
  },
  {
    id: "55555555-5555-4555-8555-555555555502",
    name: "Botanical Field Guide",
    sharing: { kind: "joined", owner: "Rowan Hale" },
    today: TODAY,
    passages: [
      {
        id: "55555555-5555-4555-8555-555555555521",
        name: "Field Notes",
        type: "quick-note",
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
  title: "Features/Quick Add/Quick Add",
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
