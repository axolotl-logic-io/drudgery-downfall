import { fn } from "storybook/test";
import { ItemMoveDialog } from "@/components/features/passages/move-item-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  OPEN_TASK,
  TALLIES,
  THESIS_ID,
} from "../../../fixtures/passages.ts";

const meta = preview.meta({
  component: ItemMoveDialog,
  tags: ["autodocs"],
  args: {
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
      options: [{ value: TALLIES.id, label: TALLIES.name }],
    },
  },
});

export const Move = meta.story({});

export const MoveProblem = meta.story({
  args: { problem: "Exercise already has that text." },
});
