import { createRef } from "react";
import { fn } from "storybook/test";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { TASK_PASSAGE_TASKS, TASKS } from "../../../fixtures/passages.ts";

const save = fn((): Promise<boolean> => Promise.resolve(true));
const setOpen = fn();

// The dialog that writes a task into a list, such as a task.
const meta = preview.meta({
  component: TaskDialog,
  tags: ["autodocs"],
});

export const AddTask = meta.story({
  render: () => (
    <TaskDialog
      choice={{ kind: "add" }}
      contents={TASK_PASSAGE_TASKS}
      fallback={createRef<HTMLElement>()}
      list={TASKS}
      onClose={setOpen}
      run={save}
    />
  ),
});
