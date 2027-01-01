"use client";

import type { ComponentProps, JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { ReorderableList } from "@/web/base/reorderable-list.tsx";

function TaskGroup({
  tasks,
  row,
  ...list
}: Pick<ComponentProps<typeof ReorderableList>, "label" | "onMove"> & {
  readonly tasks: readonly Task[];
  readonly row: (task: Task) => JSX.Element;
}): JSX.Element | null {
  if (tasks.length === 0) {
    return null;
  }
  return (
    <ReorderableList
      {...list}
      className="flex min-w-0 flex-col divide-y divide-line-row font-body text-base"
    >
      {tasks.map(row)}
    </ReorderableList>
  );
}

export { TaskGroup };
