import type { JSX } from "react";
import { fn } from "storybook/test";
import {
  PassageAdd,
  PassageTaskGroups,
} from "@/components/features/passages/passage-add.tsx";
import type { Task } from "@/shared/domain/passages/task.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  entryWith,
  OPEN_TASK,
  TASK_PASSAGE_TASKS,
  TASKS,
} from "../../../fixtures/passages.ts";

// Draws a group of tasks as the passage page would, as a plain list.
function group(items: readonly Task[], label: string): JSX.Element | null {
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-label={label}>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
    </section>
  );
}

const meta = preview.meta({
  component: PassageAdd,
  tags: ["autodocs"],
  args: {
    type: "task",
    entry: entryWith(""),
    cadence: undefined,
    setCadence: fn(),
    busy: false,
  },
});

export const Empty = meta.story({});

export const Typing = meta.story({
  args: { entry: entryWith("Call the bank") },
});

export const Refused = meta.story({
  args: {
    entry: entryWith(OPEN_TASK.text, "This passage already has that task."),
  },
});

export const WeeklyCadence = meta.story({ args: { cadence: "weekly" } });

export const Results = meta.story({
  render: () => (
    <PassageTaskGroups
      type="task"
      contents={TASK_PASSAGE_TASKS}
      group={group}
      name={TASKS.name}
    />
  ),
});

export const NoResults = meta.story({
  render: () => (
    <PassageTaskGroups
      type="tally"
      contents={[]}
      group={group}
      name={TASKS.name}
    />
  ),
});
