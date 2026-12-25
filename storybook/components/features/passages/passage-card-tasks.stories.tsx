import { createRef, type JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { PassageCardTasks } from "@/components/features/passages/passage-card-tasks.tsx";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const ROWS: JSX.Element = (
  <ul className="px-1.5">
    {TASK_PASSAGE_TASKS.map(({ id, text }) => (
      <li className="py-1" key={id}>
        {text}
      </li>
    ))}
  </ul>
);

// A pinned passage's tasks in a card on its grimoire's overview.
const meta = preview.meta({
  component: PassageCardTasks,
  args: {
    passage: TASKS,
    href: grimoirePath(THESIS_ID, TASKS.id),
    onPin: fn(),
    count: TASK_PASSAGE_TASKS.length,
    sectionRef: createRef<HTMLElement>(),
    addRef: createRef<HTMLButtonElement>(),
    onAdd: fn(),
    children: ROWS,
  },
});

export const Pinned = meta.story({});

export const PinnedEmpty = meta.story({ args: { count: 0, children: null } });
