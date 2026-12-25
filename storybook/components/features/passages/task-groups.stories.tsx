import type { JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  TALLIES,
  TASK_PASSAGE_TASKS,
  TASKS,
} from "#storybook/shared/passages.ts";
import {
  PassageTaskGroups,
  TaskGroup,
} from "@/components/features/passages/task-groups.tsx";
import type { Task } from "@/domain/features/passages/task.ts";

function row(task: Task): JSX.Element {
  return <li key={task.id}>{task.text}</li>;
}

const meta = preview.meta({
  component: PassageTaskGroups,
  args: {
    passage: TASKS,
    contents: TASK_PASSAGE_TASKS,
    row,
    layout: "rows",
    onMove: fn(),
  },
});

export const Results = meta.story({});

export const NoResults = meta.story({
  args: { passage: TALLIES, contents: [] },
});

export const Group = meta.story({
  render: () => (
    <TaskGroup
      tasks={TASK_PASSAGE_TASKS}
      row={row}
      label={TASKS.name}
      layout="rows"
    />
  ),
});
