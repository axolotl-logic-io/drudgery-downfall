import { Button } from "@/components/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/ui/dialog-actions.tsx";
import { TextField } from "@/components/ui/field.tsx";
import { FormDialog } from "@/components/ui/form-dialog.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: FormDialog,
  tags: ["autodocs"],
  args: {
    title: "Rename grimoire",
    description: "Choose a name you will recognize in your grimoires.",
    closeLabel: "Close",
    trigger: <Button>Rename</Button>,
    children: (
      <form className="flex flex-col gap-4">
        <TextField defaultValue="Thesis" label="Name" name="name" />
        <DialogActions>
          <DialogCancel>Cancel</DialogCancel>
          <Button type="submit">Save</Button>
        </DialogActions>
      </form>
    ),
  },
});

export const Form = meta.story({});

export const Sheet = meta.story({
  args: { sheet: true },
});

export const Wide = meta.story({
  args: { wide: true },
});
