import { DateLeaf } from "@/shared/presentation/dates/date-leaf.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Presentation/Dates/Date Leaf",
  component: DateLeaf,
  tags: ["autodocs"],
  args: {
    words: { month: "Dec", dayOfMonth: "24", past: false },
    label: "Thursday 24 December 2026",
  },
});

export const Coming = meta.story({});

export const Past = meta.story({
  args: { words: { month: "Nov", dayOfMonth: "3", past: true } },
});

export const Compact = meta.story({
  args: { compact: true },
});
