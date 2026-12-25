import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { CADENCE_OPTIONS } from "#storybook/shared/cadence-select.ts";
import { NativeSelectField } from "@/components/base/field.tsx";

const meta = preview.meta({
  component: NativeSelectField,
  args: {
    defaultValue: "weekdays",
    label: "Cadence",
    onValueChange: fn(),
    options: CADENCE_OPTIONS,
  },
});

export const Default = meta.story({});

export const WithHintAndError = meta.story({
  args: {
    error: "Choose how often the task comes back.",
    hint: "How often the task comes back.",
  },
});

export const Disabled = meta.story({ args: { disabled: true } });
