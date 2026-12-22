import { Seal } from "@/components/features/grimoires/seal.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: Seal,
  tags: ["autodocs"],
  args: { children: "T" },
});

export const Default = meta.story({});

export const Compact = meta.story({
  args: { compact: true },
});
