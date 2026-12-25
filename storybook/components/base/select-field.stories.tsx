import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  CADENCE_OPTIONS,
  openCadenceList,
} from "#storybook/shared/cadence-select.ts";
import { SelectField } from "@/components/base/field.tsx";

const meta = preview.meta({
  component: SelectField,
  args: {
    defaultValue: "weekdays",
    label: "Cadence",
    name: "cadence",
    onValueChange: fn(),
    options: CADENCE_OPTIONS,
  },
});

export const Default = meta.story({});

export const Open = meta.story({ play: openCadenceList });

export const WithHint = meta.story({
  args: { hint: "How often the task comes back." },
});

export const WithError = meta.story({
  args: {
    defaultValue: undefined,
    error: "Choose how often the task comes back.",
  },
});

export const Disabled = meta.story({ args: { disabled: true } });
