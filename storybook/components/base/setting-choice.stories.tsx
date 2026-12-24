import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { SettingChoice } from "@/components/base/setting-choice.tsx";

const meta = preview.meta({
  component: SettingChoice,
  args: {
    name: "sounds",
    label: "Play sounds",
    hint: "Play a sound when a timer ends.",
    checked: false,
    onChange: fn(),
  },
});

export const SwitchChoice = meta.story({});
