import { createRef } from "react";
import { fn } from "storybook/test";
import { SpellDialog } from "@/client/features/passages/spell-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { TASK_SPELLS, TASKS } from "../../../fixtures/passages.ts";

const save = fn((): Promise<boolean> => Promise.resolve(true));
const setOpen = fn();

// The dialog that writes a spell into a list, such as a task.
const meta = preview.meta({
  title: "Features/Passages/Spell Dialog",
  component: SpellDialog,
  tags: ["autodocs"],
});

export const AddSpell = meta.story({
  render: () => (
    <SpellDialog
      choice={{ kind: "add" }}
      contents={TASK_SPELLS}
      fallback={createRef<HTMLElement>()}
      list={TASKS}
      onClose={setOpen}
      run={save}
    />
  ),
});
