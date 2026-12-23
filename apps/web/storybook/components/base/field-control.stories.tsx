import {
  NativeSelect,
  TextArea,
  TextInput,
} from "@/components/base/field-control.tsx";
import preview from "../../../.storybook/preview.tsx";

const NOTE =
  "Press the specimens flat before the ink dries.\nLabel each sheet with the date and place.";

const meta = preview.meta({
  component: TextInput,
  args: { "aria-label": "Grimoire name", defaultValue: "Garden" },
});

export const Input = meta.story({});

export const InvalidInput = meta.story({
  args: { "aria-invalid": true, defaultValue: "" },
});

export const DisabledInput = meta.story({
  args: { disabled: true },
});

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

export const DisabledSelect = meta.story({
  render: () => (
    <NativeSelect
      aria-label="Cadence"
      disabled={true}
      options={[{ value: "daily", label: "Every day" }]}
    />
  ),
});
