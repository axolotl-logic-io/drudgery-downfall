import { fn } from "storybook/test";
import { ItemMoveDialog } from "@/client/features/passages/move-item-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  DEADLINES,
  MOVE_GRIMOIRES,
  OPEN_TASK,
  THESIS_ID,
} from "../../../fixtures/passages.ts";

const meta = preview.meta({
  title: "Features/Passages/Item Move Dialog",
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
