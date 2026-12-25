import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { TASK_PASSAGE_TASKS, TASKS } from "#storybook/shared/passages.ts";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";

// The dialog that writes a task into a passage.
const meta = preview.meta({
  component: TaskDialog,
  args: {
    passage: TASKS,
    contents: TASK_PASSAGE_TASKS,
    onSave: fn((): Promise<boolean> => Promise.resolve(true)),
    finalFocus: fn((): boolean => true),
    onClosed: fn(),
  },
});

export const AddTask = meta.story({});
