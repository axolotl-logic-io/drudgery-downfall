import type { JSX } from "react";
import { fn } from "storybook/test";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { ComposerDialogForm } from "@/components/features/passages/composer-dialog-form.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import preview from "../../../../.storybook/preview.tsx";
import { shouldReturnFocus } from "../../../fixtures/callbacks.ts";

const TRIGGER: JSX.Element = <Button>Add a task</Button>;
const BODY: JSX.Element = <TextField label="Task" name="text" />;

// The dialog around a task composer's fields.
const meta = preview.meta({
  component: ComposerDialogForm,
  tags: ["autodocs"],
  args: {
    dialog: {
      title: "Add a task",
      closeLabel: "Close",
      trigger: TRIGGER,
      cancelLabel: "Cancel",
      submitLabel: "Add",
      pending: "Adding…",
    },
    busy: false,
    saving: false,
    open: true,
    send: fn(),
    body: BODY,
    problem: undefined,
    changeOpen: fn(),
    opened: shouldReturnFocus,
    reset: shouldReturnFocus,
  },
});

export const Open = meta.story({});

export const Saving = meta.story({ args: { busy: true, saving: true } });

export const Problem = meta.story({
  args: { problem: PASSAGES_COPY.saveFailed },
});

export const Closed = meta.story({ args: { open: false } });
