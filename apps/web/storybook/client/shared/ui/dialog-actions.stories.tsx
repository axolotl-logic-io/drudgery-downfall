import { Dialog } from "@base-ui/react/dialog";
import type { ComponentType, JSX } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/client/shared/ui/dialog-actions.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The row of buttons at the foot of a dialog. Its Cancel button closes the
// dialog that holds it, so the stories sit inside an open dialog root.
const meta = preview.meta({
  title: "Shared UI/Dialog Actions",
  component: DialogActions,
  tags: ["autodocs"],
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <Dialog.Root defaultOpen={true}>
        <Story />
      </Dialog.Root>
    ),
  ],
});

export const Default = meta.story({
  render: () => (
    <DialogActions>
      <DialogCancel>Cancel</DialogCancel>
      <Button type="submit">Save</Button>
    </DialogActions>
  ),
});

export const Sticky = meta.story({
  render: () => (
    <DialogActions sticky={true}>
      <DialogCancel>Cancel</DialogCancel>
      <Button type="submit">Save</Button>
    </DialogActions>
  ),
});

export const CancelDisabled = meta.story({
  render: () => (
    <DialogActions>
      <DialogCancel disabled={true}>Cancel</DialogCancel>
      <Button type="submit">Save</Button>
    </DialogActions>
  ),
});
