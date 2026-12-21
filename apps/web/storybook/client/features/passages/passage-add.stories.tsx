import type { JSX } from "react";
import { fn } from "storybook/test";
import {
  PassageAdd,
  PassageTaskGroups,
} from "@/client/features/passages/passage-add.tsx";
import type { Task } from "@/shared/contracts/passages/task.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  COMING_DATE,
  DATE_TASKS,
  DEADLINES,
  entryWith,
  OPEN_TASK,
  TASK_PASSAGE_TASKS,
  TASKS,
  TODAY,
} from "../../../fixtures/passages.ts";

const setPastOpen = fn();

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
    addInDialog: undefined,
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

export const AddsInDialog = meta.story({
  args: { type: "date", addInDialog: fn() },
});

export const Results = meta.story({
  render: () => (
    <PassageTaskGroups
      contents={TASK_PASSAGE_TASKS}
      fresh={undefined}
      group={group}
      name={TASKS.name}
      pastOpen={false}
      setPastOpen={setPastOpen}
      today={TODAY}
      type="task"
    />
  ),
});

export const DateResults = meta.story({
  render: () => (
    <PassageTaskGroups
      contents={DATE_TASKS}
      fresh={{ text: COMING_DATE.text, day: "2026-04-15" }}
      group={group}
      name={DEADLINES.name}
      pastOpen={true}
      setPastOpen={setPastOpen}
      today={TODAY}
      type="date"
    />
  ),
});
