import { Dialog } from "@base-ui/react/dialog";
import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";

const meta = preview.meta({
  component: DialogActions,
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
