import { OriginalText } from "@/components/features/passages/original-text.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The text a dialog is about to change, quoted above its form.
const meta = preview.meta({
  component: OriginalText,
  tags: ["autodocs"],
  args: {
    label: "Task",
    text: "Draft the abstract and book the reading room",
  },
});

export const OneLine = meta.story({});

export const SeveralLines = meta.story({
  args: {
    label: "Note",
    text: "Chapter 4 covers parish field clubs.\nCompare it with the correspondence societies in chapter 6, which kept their own lists of members, specimens, and dates.",
  },
});
