import type { JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { Button } from "@/components/base/button.tsx";
import { validateTaskText } from "@/components/features/passages/task-editor.ts";
import { TaskFormDialog } from "@/components/features/passages/task-form-dialog.tsx";

const save = fn((): Promise<boolean> => Promise.resolve(true));
const TRIGGER: JSX.Element = <Button>Add a task</Button>;

const meta = preview.meta({
  component: TaskFormDialog,
  args: {
    label: "Task",
    validate: (text: string) => validateTaskText(t, text),
    onSave: save,
    title: "Add a task",
    closeLabel: "Close",
    trigger: TRIGGER,
    initiallyOpen: true,
    cancelLabel: "Cancel",
    submitLabel: "Add",
    busyLabel: "Adding…",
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
