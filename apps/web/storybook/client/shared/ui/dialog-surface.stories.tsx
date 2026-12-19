import { Dialog } from "@base-ui/react/dialog";
import type { ComponentType, JSX } from "react";
import { DialogSurface } from "@/client/shared/ui/dialog-surface.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The surface every dialog draws in. Base UI's Dialog provides its state, so
// the story keeps the dialog open.
const meta = preview.meta({
  title: "Shared UI/Dialog Surface",
  component: DialogSurface,
  tags: ["autodocs"],
  args: {
    title: "Move to another passage",
    description: "Choose where Water the seedlings goes.",
    children: <p>Thesis › Tasks</p>,
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <Dialog.Root defaultOpen={true}>
        <Dialog.Portal>
          <Story />
        </Dialog.Portal>
      </Dialog.Root>
    ),
  ],
});

export const Default = meta.story({});

export const Sheet = meta.story({
  args: { sheet: true },
});
