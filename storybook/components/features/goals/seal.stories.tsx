import preview from "#.storybook/preview.tsx";
import { Seal } from "@/web/features/goals/seal.tsx";

const meta = preview.meta({
  component: Seal,
  args: { children: "T" },
});

export const Default = meta.story({});

export const Pending = meta.story({
  args: { tone: "pending" },
});
