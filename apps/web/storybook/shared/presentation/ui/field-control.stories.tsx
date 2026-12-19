import {
  TextArea,
  TextInput,
} from "@/shared/presentation/ui/field-control.tsx";
import preview from "../../../../.storybook/preview.tsx";

const NOTE =
  "Press the specimens flat before the ink dries.\nLabel each sheet with the date and place.";

const meta = preview.meta({
  title: "Shared UI/Field Control",
  component: TextInput,
  tags: ["autodocs"],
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
