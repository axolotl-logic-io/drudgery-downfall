import preview from "#.storybook/preview.tsx";
import { NewGrimoire } from "@/web/features/grimoires/new-grimoire.tsx";

const meta = preview.meta({
  component: NewGrimoire,
  parameters: {
    layout: "centered",
  },
});

export const Default = meta.story({});
