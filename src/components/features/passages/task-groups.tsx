"use client";

import type { ComponentProps, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import {
  PassageEmpty,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

function TaskGroup({
  tasks,
  row,
  layout,
  zone,
  ...list
}: Pick<ComponentProps<typeof ReorderableList>, "label" | "onMove" | "zone"> & {
  readonly tasks: readonly Task[];
  readonly row: (task: Task) => JSX.Element;
  readonly layout: "rows" | "cards";
}): JSX.Element | null {
  if (tasks.length === 0 && zone === undefined) {
    return null;
  }
  return (
    <ReorderableList
      {...list}
      className={mergeClasses(
        "flex min-w-0 flex-col font-body text-base",
        layout === "rows" && "divide-y divide-line-row",
        layout === "cards" && "grid grid-cols-editable-cards gap-3",
        zone !== undefined && "py-1",
        tasks.length === 0 && "hidden",
      )}
      layout={layout}
      zone={zone}
    >
      {tasks.map(row)}
    </ReorderableList>
  );
}

function PassageTaskGroups({
  passage: { type, name },
  contents,
  onMove,
  ...group
}: Pick<ComponentProps<typeof TaskGroup>, "row" | "layout" | "onMove"> & {
  readonly passage: Passage;
  readonly contents: readonly Task[];
}): JSX.Element {
  const open = contents.filter(({ checkedOff }) => !checkedOff);
  const done = contents.filter(({ checkedOff }) => checkedOff);
  return (
    <>
      {contents.length === 0 && (
        <PassageEmpty>{PASSAGE_PAGE_COPY.empty(type)}</PassageEmpty>
      )}
      <TaskGroup {...group} tasks={open} label={name} onMove={onMove} />
      {done.length > 0 && (
        <PassageSection title={PASSAGES_COPY.done} count={done.length}>
          <TaskGroup {...group} tasks={done} label={PASSAGES_COPY.done} />
        </PassageSection>
      )}
    </>
  );
}

export { PassageTaskGroups, TaskGroup };
