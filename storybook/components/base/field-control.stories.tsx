import preview from "#.storybook/preview.tsx";
import {
  NativeSelect,
  TextArea,
  TextInput,
} from "@/components/base/field-control.tsx";

const NOTE =
  "Press the specimens flat before the ink dries.\nLabel each sheet with the date and place.";

const meta = preview.meta({
  component: TextInput,
  args: { "aria-label": "Grimoire name", defaultValue: "Garden" },
});

export const Input = meta.story({});

export const Area = meta.story({
  render: () => <TextArea aria-label="Note" defaultValue={NOTE} rows={4} />,
});

export const Select = meta.story({
  render: () => (
    <NativeSelect
      aria-label="Cadence"
      defaultValue="weekdays"
      options={[
        { value: "daily", label: "Every day" },
        { value: "weekdays", label: "Weekdays" },
      ]}
    />
  ),
});
