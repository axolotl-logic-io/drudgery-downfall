import preview from "#.storybook/preview.tsx";
import { SoundChoices } from "@/components/features/sounds/sound-choices.tsx";

const meta = preview.meta({
  component: SoundChoices,
});

export const Settings = meta.story({});
