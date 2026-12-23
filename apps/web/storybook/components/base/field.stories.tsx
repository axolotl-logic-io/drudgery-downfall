import type { StoryContext } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, fn, screen } from "storybook/test";
import {
  NativeSelectField,
  SelectControl,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/base/field.tsx";
import preview from "../../../.storybook/preview.tsx";

const onCadence = fn();

const OPTIONS: ComponentProps<typeof SelectField>["options"] = [
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Once a week", description: "On the same day" },
  { value: "monthly", label: "Once a month", disabled: true },
];

// Opens the select and leaves its list open, so the accessibility check
// covers the list.
async function openList({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> {
  await userEvent.click(canvas.getByRole("combobox", { name: "Cadence" }));
  await expect(
    await screen.findByRole("listbox", { name: "Cadence" }),
  ).toBeVisible();
}

const meta = preview.meta({
  component: TextField,
  tags: ["autodocs"],
  args: {
    defaultValue: "Garden",
    label: "Grimoire name",
    name: "name",
  },
});

export const Default = meta.story({});

export const WithHint = meta.story({
  args: { hint: "Choose a name you will recognize in your workspace." },
});

export const WithError = meta.story({
  args: {
    defaultValue: "",
    error: "Enter a name for this grimoire.",
    required: true,
  },
});

export const Disabled = meta.story({
  args: { disabled: true },
});

export const LongContent = meta.story({
  args: {
    defaultValue:
      "A very long grimoire name that remains readable within a narrow phone viewport",
  },
});

export const SelectDefault = meta.story({
  render: () => (
    <SelectField
      defaultValue="weekdays"
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const SelectOpen = meta.story({
  render: () => (
    <SelectField
      defaultValue="weekdays"
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
  play: openList,
});

export const SelectWithHint = meta.story({
  render: () => (
    <SelectField
      defaultValue="weekdays"
      hint="How often the task comes back."
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const SelectWithError = meta.story({
  render: () => (
    <SelectField
      error="Choose how often the task comes back."
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const SelectDisabled = meta.story({
  render: () => (
    <SelectField
      disabled={true}
      defaultValue="weekdays"
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const NativeSelectDefault = meta.story({
  render: () => (
    <NativeSelectField
      defaultValue="weekdays"
      label="Cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const NativeSelectWithHintAndError = meta.story({
  render: () => (
    <NativeSelectField
      defaultValue="weekdays"
      error="Choose how often the task comes back."
      hint="How often the task comes back."
      label="Cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const NativeSelectDisabled = meta.story({
  render: () => (
    <NativeSelectField
      defaultValue="weekdays"
      disabled={true}
      label="Cadence"
      options={OPTIONS}
    />
  ),
});

export const BareSelectControl = meta.story({
  render: () => (
    <SelectControl
      defaultValue="daily"
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
});

export const BareSelectControlOpen = meta.story({
  render: () => (
    <SelectControl
      defaultValue="daily"
      label="Cadence"
      name="cadence"
      onValueChange={onCadence}
      options={OPTIONS}
    />
  ),
  play: openList,
});

export const TextAreaDefault = meta.story({
  render: () => (
    <TextAreaField
      defaultValue="Plant the first row of seeds."
      hint="Record details you want to revisit later."
      label="Notes"
      name="notes"
      rows={5}
    />
  ),
});

export const TextAreaWithError = meta.story({
  render: () => (
    <TextAreaField
      defaultValue=""
      error="Enter notes before saving."
      label="Notes"
      name="notes"
      required={true}
      rows={5}
    />
  ),
});
