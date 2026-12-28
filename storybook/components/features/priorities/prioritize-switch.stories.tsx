import preview from "#.storybook/preview.tsx";
import { PrioritizeSwitch } from "@/client/features/priorities/prioritize-switch.tsx";

const meta = preview.meta({
  component: PrioritizeSwitch,
  args: { isOn: false },
});

export const Default = meta.story({});

export const On = meta.story({ args: { isOn: true } });
