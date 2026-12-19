import { createRef } from "react";
import { fn } from "storybook/test";
import { DateDialog } from "@/client/features/passages/date-dialogs.tsx";
import type { DateDraft } from "@/client/features/passages/dated.ts";
import { ItemMoveDialog } from "@/client/features/passages/move-item-dialog.tsx";
import { SpellDialog } from "@/client/features/passages/spell-dialog.tsx";
import type { SpellChange } from "@/shared/domain/passages/spell.ts";
import preview from "../../../.storybook/preview.tsx";
import {
  COMING_DATE,
  DEADLINES,
  MOVE_GRIMOIRES,
  OPEN_TASK,
  TASK_SPELLS,
  TASKS,
  THESIS_ID,
  TODAY,
} from "../../fixtures/passages.ts";

function addDate({ text, day }: DateDraft): SpellChange {
  return { kind: "add", text, day };
}

const ACTIONS = {
  closed: fn((): boolean => true),
  save: fn((): Promise<boolean> => Promise.resolve(true)),
  setOpen: fn(),
};

const meta = preview.meta({
  title: "Features/Passages/Passage Dialogs",
  component: ItemMoveDialog,
  tags: ["autodocs"],
  args: {
    type: "task",
    item: OPEN_TASK,
    open: true,
    setOpen: fn(),
    busy: false,
    closed: fn((): boolean => true),
    submit: fn(),
    problem: undefined,
    quests: MOVE_GRIMOIRES,
    questId: THESIS_ID,
    destination: undefined,
    destinationGrimoire: THESIS_ID,
    chooseGrimoire: fn(),
    passageField: {
      value: "",
      onValueChange: fn(),
      options: [{ value: DEADLINES.id, label: DEADLINES.name }],
    },
  },
});

export const Move = meta.story({});

export const MoveProblem = meta.story({
  args: { problem: "Deadlines already has that text." },
});

export const AddSpell = meta.story({
  render: () => (
    <SpellDialog
      choice={{ kind: "add" }}
      contents={TASK_SPELLS}
      fallback={createRef<HTMLElement>()}
      list={TASKS}
      onClose={ACTIONS.setOpen}
      run={ACTIONS.save}
    />
  ),
});

export const AddDate = meta.story({
  render: () => (
    <DateDialog
      closed={ACTIONS.closed}
      open={true}
      opened={{
        list: DEADLINES,
        today: TODAY,
        draft: { text: "", day: TODAY },
        title: "Add a date",
        submit: "Add",
        change: addDate,
      }}
      save={ACTIONS.save}
      setOpen={ACTIONS.setOpen}
    />
  ),
});

export const EditDate = meta.story({
  render: () => (
    <DateDialog
      closed={ACTIONS.closed}
      open={true}
      opened={{
        list: DEADLINES,
        today: TODAY,
        draft: { text: COMING_DATE.text, day: "2026-04-15" },
        title: "Change the date",
        submit: "Save",
        change: addDate,
      }}
      save={ACTIONS.save}
      setOpen={ACTIONS.setOpen}
    />
  ),
});
