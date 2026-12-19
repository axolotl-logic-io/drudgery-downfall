import { fn } from "storybook/test";
import { SettingChoice } from "@/shared/presentation/ui/setting-choice.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Setting Choice",
  component: SettingChoice,
  tags: ["autodocs"],
  args: {
    name: "sounds",
    label: "Play sounds",
    hint: "Play a sound when a timer ends.",
    checked: true,
    kind: "checkbox",
  },
});

export const Checkbox = meta.story({});

export const SwitchChoice = meta.story({
  args: { kind: "switch", checked: false, onChange: fn() },
});

export const Framed = meta.story({
  args: { kind: "switch", framed: true, onChange: fn() },
});
