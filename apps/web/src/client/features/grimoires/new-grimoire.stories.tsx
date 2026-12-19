import { NewGrimoire } from "@/client/features/grimoires/new-grimoire.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Features/Grimoires/New Grimoire",
  component: NewGrimoire,
  parameters: {
    layout: "centered",
  },
});

export const Default = meta.story({});

export const Disabled = meta.story({
  args: {
    disabled: true,
  },
});
