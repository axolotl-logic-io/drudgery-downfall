import { fn } from "storybook/test";
import { SettingChoice } from "@/components/base/setting-choice.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: SettingChoice,
  tags: ["autodocs"],
  args: {
    name: "sounds",
    label: "Play sounds",
    hint: "Play a sound when a timer ends.",
    checked: false,
    onChange: fn(),
  },
});

export const SwitchChoice = meta.story({});
