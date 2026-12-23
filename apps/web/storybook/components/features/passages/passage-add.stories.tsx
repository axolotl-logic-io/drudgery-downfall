import type { StoryContext } from "@storybook/nextjs-vite";
import { createRef, type JSX } from "react";
import { fn, screen } from "storybook/test";
import {
  PassageAdd,
  PassageTaskGroups,
} from "@/components/features/passages/passage-add.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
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

type PlayContext = Pick<StoryContext, "canvas" | "userEvent">;

// Types text in the box.
async function type(
  { canvas, userEvent }: PlayContext,
  text: string,
): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: PASSAGES_COPY.addTask }),
    text,
  );
}

const meta = preview.meta({
  component: PassageAdd,
  tags: ["autodocs"],
  args: {
    list: TASKS,
    contents: TASK_PASSAGE_TASKS,
    fieldRef: createRef<HTMLInputElement>(),
    runOn: fn(() => Promise.resolve(true)),
    busy: false,
  },
});

export const Empty = meta.story({});

export const Typing = meta.story({
  play: (context: PlayContext): Promise<void> => type(context, "Call the bank"),
});

export const Refused = meta.story({
  play: (context: PlayContext): Promise<void> =>
    type(context, `${OPEN_TASK.text}{Enter}`),
});

export const WeeklyCadence = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: CADENCE_COPY.menu(CADENCE_COPY.choice(undefined)),
      }),
    );
    await userEvent.click(
      await screen.findByRole("menuitemradio", {
        name: CADENCE_COPY.repeat("weekly"),
      }),
    );
  },
});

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
