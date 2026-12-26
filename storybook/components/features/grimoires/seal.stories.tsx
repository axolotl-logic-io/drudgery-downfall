import preview from "#.storybook/preview.tsx";
import { Seal } from "@/client/features/grimoires/seal.tsx";

const meta = preview.meta({
  component: Seal,
  args: { children: "T" },
});

export const Default = meta.story({});

export const Pending = meta.story({
  args: { tone: "pending" },
});
