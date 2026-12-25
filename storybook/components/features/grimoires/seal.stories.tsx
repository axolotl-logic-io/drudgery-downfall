import preview from "#.storybook/preview.tsx";
import { Seal } from "@/components/features/grimoires/seal.tsx";

const meta = preview.meta({
  component: Seal,
  args: { children: "T" },
});

export const Default = meta.story({});

export const Pending = meta.story({
  args: { tone: "pending" },
});
