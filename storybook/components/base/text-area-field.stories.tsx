import preview from "#.storybook/preview.tsx";
import { TextAreaField } from "@/components/base/field.tsx";

const meta = preview.meta({
  component: TextAreaField,
  args: { label: "Notes", name: "notes", rows: 5 },
});

export const Default = meta.story({
  args: {
    defaultValue: "Plant the first row of seeds.",
    hint: "Record details you want to revisit later.",
  },
});

export const WithError = meta.story({
  args: {
    defaultValue: "",
    error: "Enter notes before saving.",
    required: true,
  },
});
