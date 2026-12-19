import { AppearanceChoices } from "@/client/features/appearance/appearance-choices.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Features/Appearance/Appearance Choices",
  component: AppearanceChoices,
  tags: ["autodocs"],
});

export const Panel = meta.story({
  args: {
    settings: false,
  },
});

export const Settings = meta.story({
  args: {
    settings: true,
  },
});
