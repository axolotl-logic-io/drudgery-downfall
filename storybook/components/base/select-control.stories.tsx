import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { CADENCE_OPTIONS } from "#storybook/shared/cadence-select.ts";
import { SelectControl } from "@/components/base/field.tsx";

const meta = preview.meta({
  component: SelectControl,
  args: {
    defaultValue: "daily",
    label: "Cadence",
    name: "cadence",
    onValueChange: fn(),
    options: CADENCE_OPTIONS,
  },
});

export const Default = meta.story({});
