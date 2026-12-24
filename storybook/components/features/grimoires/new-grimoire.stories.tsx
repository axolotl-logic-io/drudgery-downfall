import preview from "#.storybook/preview.tsx";
import { NewGrimoire } from "@/components/features/grimoires/new-grimoire.tsx";

const meta = preview.meta({
  component: NewGrimoire,
  parameters: {
    layout: "centered",
  },
});

export const Default = meta.story({});
