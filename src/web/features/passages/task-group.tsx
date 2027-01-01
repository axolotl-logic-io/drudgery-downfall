"use client";

import type { ComponentProps, JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { ReorderableList } from "@/web/base/reorderable-list.tsx";

function TaskGroup({
  tasks,
  row,
  layout,
  ...list
}: Pick<ComponentProps<typeof ReorderableList>, "label" | "onMove"> & {
  readonly tasks: readonly Task[];
  readonly row: (task: Task) => JSX.Element;
  readonly layout: "rows" | "cards";
}): JSX.Element | null {
  if (tasks.length === 0) {
    return null;
  }
  return (
    <ReorderableList
      {...list}
      className={mergeClasses(
        "flex min-w-0 flex-col font-body text-base",
        layout === "rows" && "divide-y divide-line-row",
        layout === "cards" && "grid grid-cols-editable-cards gap-3",
      )}
      layout={layout}
    >
      {tasks.map(row)}
    </ReorderableList>
  );
}

export { TaskGroup };
