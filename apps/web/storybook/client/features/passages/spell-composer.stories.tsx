import type { JSX } from "react";
import { fn } from "storybook/test";
import { editorFor } from "@/client/features/passages/passage-changes.ts";
import { SpellComposer } from "@/client/features/passages/spell-composer.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { DEADLINES, TODAY } from "../../../fixtures/passages.ts";

const { validate } = editorFor("task");
const save = fn((): Promise<boolean> => Promise.resolve(true));
const keepFocus = fn((): boolean => true);
const TRIGGER: JSX.Element = <Button>Add a task</Button>;

// The form that writes a new spell. Home, quick add, and the spell dialogs all
// open it.
const meta = preview.meta({
  title: "Features/Passages/Spell Composer",
  component: SpellComposer,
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

export const InDateDialog = meta.story({
  args: {
    field: { label: "Date", hint: "Name the day." },
    date: { destination: DEADLINES.name, today: TODAY, title: "Pick a day" },
  },
});

export const Repeating = meta.story({
  args: {
    dialog: undefined,
    repeat: { save: "Save", saving: "Saving…" },
    multiline: true,
  },
});
