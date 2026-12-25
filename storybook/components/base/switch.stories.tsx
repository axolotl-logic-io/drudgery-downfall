import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { Switch } from "@/components/base/switch.tsx";

const meta = preview.meta({
  component: Switch,
  args: { "aria-label": "Show seconds", checked: false, onChange: fn() },
});

export const Off = meta.story({});

export const On = meta.story({
  args: { checked: true },
});

export const Disabled = meta.story({
  args: { checked: true, disabled: true },
});
