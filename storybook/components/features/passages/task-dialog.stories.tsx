import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { HABITS, SECTION_TWO, TASK_PASSAGE_TASKS, TASKS } from "#storybook/shared/passages.ts";
import { TaskDialog } from "@/web/features/passages/task-dialog.tsx";

const meta = preview.meta({
  component: TaskDialog,
  args: {
    passage: TASKS,
    contents: TASK_PASSAGE_TASKS,
    labels: [SECTION_TWO],
    onSave: fn((): Promise<boolean> => Promise.resolve(true)),
    finalFocus: fn((): boolean => true),
    onClosed: fn(),
  },
});

export const AddTask = meta.story({});

export const AddHabit = meta.story({ args: { passage: HABITS, contents: [] } });

export const EditTask = meta.story({
  args: { task: TASK_PASSAGE_TASKS[0], passageHref: "/" },
});
