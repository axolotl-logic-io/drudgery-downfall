import type { ChangeEvent, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { Switch } from "@/components/base/switch.tsx";

const meta = preview.meta({
  component: Switch,
  args: { "aria-label": "Show seconds", checked: false, onChange: fn() },
});

function bareSwitch(
  isChecked: boolean,
  change: (next: boolean) => void,
): JSX.Element {
  return (
    <Switch
      aria-label="Show seconds"
      checked={isChecked}
      onChange={(event: ChangeEvent<HTMLInputElement>): void => {
        change(event.target.checked);
      }}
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

export const Disabled = meta.story({
  args: { checked: true, disabled: true },
});
