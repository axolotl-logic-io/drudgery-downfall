import { SoundChoices } from "@/client/features/sounds/sound-choices.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Features/Sounds/Sound Choices",
  component: SoundChoices,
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

export const TimerOnly = meta.story({
  args: {
    kinds: ["timer"],
    settings: false,
  },
});
