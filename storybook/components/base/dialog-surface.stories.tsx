import { Dialog } from "@base-ui/react/dialog";
import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { DialogSurface } from "@/components/base/dialog-surface.tsx";

const meta = preview.meta({
  component: DialogSurface,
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
