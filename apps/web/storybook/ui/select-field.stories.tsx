import { fn } from "storybook/test";
import { SelectControl, SelectField } from "@/client/shared/ui/field.tsx";
import preview from "../../.storybook/preview.tsx";

const OPTIONS = [
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Once a week", description: "On the same day" },
  { value: "monthly", label: "Once a month", disabled: true },
] as const;

const meta = preview.meta({
  title: "Shared UI/Select Field",
  component: SelectField,
  tags: ["autodocs"],
  args: {
    label: "Cadence",
    name: "cadence",
    options: OPTIONS,
    defaultValue: "weekdays",
    onValueChange: fn(),
  },
});

export const Default = meta.story({});

export const WithHint = meta.story({
  args: { hint: "How often the task comes back." },
});

export const WithError = meta.story({
  args: { error: "Choose how often the task comes back." },
});

export const Disabled = meta.story({
  args: { disabled: true },
});

export const BareControl = meta.story({
  render: () => (
    <SelectControl
      aria-label="Cadence"
      defaultValue="daily"
      name="cadence"
      onValueChange={fn()}
      options={OPTIONS}
    />
  ),
});
