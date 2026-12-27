import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { TASK_PASSAGE_TASKS, TASKS } from "#storybook/shared/passages.ts";
import { TaskDialog } from "@/client/features/passages/task-dialog.tsx";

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

export const EditTask = meta.story({
  args: { task: TASK_PASSAGE_TASKS[0], passageHref: "/" },
});
