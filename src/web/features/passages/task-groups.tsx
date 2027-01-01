"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import type { Label } from "@/domain/features/passages/label.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { Button } from "@/web/base/button.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { ReorderableList } from "@/web/base/reorderable-list.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";
import { isDone } from "@/web/features/passages/passage-filters.ts";
import { PassageEmpty, PassageSection } from "@/web/features/passages/passage-heading.tsx";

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

/** The labels that the items have, in the goal's order. */
function labelsOf(tasks: readonly Task[]): Label[] {
  const labels = new Map<string, Label>();
  for (const { label } of tasks) {
    if (label !== null) {
      labels.set(label.id, label);
    }
  }
  return [...labels.values()].toSorted((a, b) => a.position - b.position);
}

function PassageTaskGroups({
  passage,
  contents,
  onMove,
  onAdd,
  ...group
}: Pick<ComponentProps<typeof TaskGroup>, "row" | "layout" | "onMove"> & {
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly onAdd: (label: string, opener: HTMLElement) => void;
}): JSX.Element {
  const t = useTranslations();
  const words = itemWords(passage.type);
  const open = contents.filter((task) => !isDone(task));
  const done = contents.filter(isDone);
  return (
    <>
      {contents.length === 0 && (
        <PassageEmpty>
          {t(`${words}.empty`, {
            field: t(`${words}.addTask`),
            button: t("passagePage.add"),
          })}
        </PassageEmpty>
      )}
      <TaskGroup
        {...group}
        tasks={open.filter(({ label }) => label === null)}
        label={passageName(t, passage)}
        onMove={onMove}
      />
      {labelsOf(open).map(({ id, name }) => {
        const labelled = open.filter(({ label }) => label?.id === id);
        return (
          <PassageSection
            key={id}
            title={name}
            count={labelled.length}
            action={
              <Button
                variant="link"
                icon="plus"
                size="sm"
                aria-haspopup="dialog"
                onClick={({ currentTarget }): void => {
                  onAdd(name, currentTarget);
                }}
              >
                {t("labels.addIn", { name })}
              </Button>
            }
          >
            <TaskGroup {...group} tasks={labelled} label={name} onMove={onMove} />
          </PassageSection>
        );
      })}
      {done.length > 0 && (
        <PassageSection title={t("passages.done")} count={done.length}>
          <TaskGroup {...group} tasks={done} label={t("passages.done")} />
        </PassageSection>
      )}
    </>
  );
}

export { PassageTaskGroups, TaskGroup };
