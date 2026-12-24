import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { TextField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import preview from "../../../.storybook/preview.tsx";
import { playOpen } from "../../shared/play-open.ts";

const meta = preview.meta({
  component: FormDialog,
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
  play: playOpen("dialog"),
});

export const Form = meta.story({});

export const Sheet = meta.story({
  args: { sheet: true },
});

export const Wide = meta.story({
  args: { wide: true },
});
