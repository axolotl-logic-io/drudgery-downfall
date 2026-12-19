import type { JSX } from "react";
import { fn } from "storybook/test";
import { Switch } from "@/shared/presentation/ui/switch.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { checkedBy } from "../../../fixtures/callbacks.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

// A two-state setting drawn as a switch, with no label beside it.
const meta = preview.meta({
  title: "Shared UI/Switch",
  component: Switch,
  tags: ["autodocs"],
  args: { "aria-label": "Show seconds", checked: false, onChange: fn() },
});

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

export const Off = meta.story({});

export const On = meta.story({
  args: { checked: true },
});

export const Interactive = meta.story({
  render: () => <StoryState initial={false} view={bareSwitch} />,
});
