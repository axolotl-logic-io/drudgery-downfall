import type { JSX } from "react";
import { fn } from "storybook/test";
import { TaskComposer } from "@/components/features/passages/task-composer.tsx";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import { Button } from "@/components/ui/button.tsx";
import preview from "../../../../.storybook/preview.tsx";

const validate: typeof TASK_EDITOR.validate = TASK_EDITOR.validate;
const save = fn((): Promise<boolean> => Promise.resolve(true));
const keepFocus = fn((): boolean => true);
const TRIGGER: JSX.Element = <Button>Add a task</Button>;

// The form that writes a new task. Home, quick add, and the task dialogs all
// open it.
const meta = preview.meta({
  component: TaskComposer,
  tags: ["autodocs"],
  args: {
    field: { label: "Task", hint: "Write one thing to do." },
    validate,
    save,
    dialog: {
      modal: {
        title: "Add a task",
        closeLabel: "Close",
        trigger: TRIGGER,
        onCloseAutoFocus: keepFocus,
        initiallyOpen: true,
      },
      cancelLabel: "Cancel",
      submitLabel: "Add",
      pending: "Adding…",
    },
  },
});

export const InDialog = meta.story({});

export const WithCadence = meta.story({
  args: { offerCadence: true, defaultCadence: "weekly" },
});

export const Editing = meta.story({
  args: { initial: "Tighten the opening argument in section two" },
});

export const Blocked = meta.story({ args: { blocked: true } });

export const Repeating = meta.story({
  args: {
    dialog: undefined,
    repeat: { save: "Save", saving: "Saving…" },
    multiline: true,
  },
});
