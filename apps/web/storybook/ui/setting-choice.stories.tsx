import type { JSX } from "react";
import { fn } from "storybook/test";
import { SettingChoice } from "@/shared/presentation/ui/setting-choice.tsx";
import { Switch } from "@/shared/presentation/ui/switch.tsx";
import preview from "../../.storybook/preview.tsx";
import { checkedBy } from "../fixtures/callbacks.ts";
import { StoryState } from "../fixtures/story-state.tsx";

function bareSwitch(
  checked: boolean,
  change: (next: boolean) => void,
): JSX.Element {
  return (
    <Switch
      aria-label="Show seconds"
      checked={checked}
      onChange={checkedBy(change)}
    />
  );
}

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

export const BareSwitch = meta.story({
  render: () => <StoryState initial={false} view={bareSwitch} />,
});
