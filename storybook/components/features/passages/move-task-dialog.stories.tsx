import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  OPEN_TASK,
  TALLIES,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { TaskMoveDialog } from "@/components/features/passages/move-task-dialog.tsx";

const meta = preview.meta({
  component: TaskMoveDialog,
  args: {
    kind: "task",
    task: OPEN_TASK,
    open: true,
    onOpenChange: fn(),
    busy: false,
    finalFocus: fn((): boolean => true),
    onSubmit: fn(),
    problem: undefined,
    grimoires: MOVE_GRIMOIRES,
    grimoireId: THESIS_ID,
    destination: undefined,
    destinationGrimoire: THESIS_ID,
    onChooseGrimoire: fn(),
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
