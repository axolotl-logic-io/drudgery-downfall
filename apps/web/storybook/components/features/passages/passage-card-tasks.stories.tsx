import { createRef, type JSX } from "react";
import { fn } from "storybook/test";
import { PassageCardTasks } from "@/components/features/passages/passage-card-tasks.tsx";
import type { PassageCard } from "@/components/features/passages/passage-view.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
} from "../../../fixtures/passages.ts";

const PASSAGE = {
  questId: THESIS_ID,
  list: TASKS,
  contents: TASK_PASSAGE_TASKS,
  moveGrimoires: MOVE_GRIMOIRES,
} as const;

const PINNED: PassageCard = {
  ...PASSAGE,
  view: "pinned",
  href: grimoirePath(THESIS_ID, TASKS.id),
  onPin: fn(),
};

const ON_GRIMOIRES_PAGE: PassageCard = {
  ...PASSAGE,
  view: "grimoires",
  label: "Tasks in Thesis",
  heading: true,
  footer: <span>3 days ago</span>,
};

const ROWS: readonly JSX.Element[] = TASK_PASSAGE_TASKS.map(({ id, text }) => (
  <li className="py-1" key={id}>
    {text}
  </li>
));
const PINNED_ROWS: JSX.Element = <ul className="px-1.5">{ROWS}</ul>;

// A passage's tasks in a card, on a grimoire's overview and on the Grimoires
// page.
const meta = preview.meta({
  component: PassageCardTasks,
  tags: ["autodocs"],
  args: {
    card: PINNED,
    count: TASK_PASSAGE_TASKS.length,
    sectionRef: createRef<HTMLElement>(),
    addRef: createRef<HTMLButtonElement>(),
    onAdd: fn(),
    children: PINNED_ROWS,
  },
});

export const Pinned = meta.story({});

export const PinnedEmpty = meta.story({ args: { count: 0, children: null } });

export const OnGrimoiresPage = meta.story({
  args: { card: ON_GRIMOIRES_PAGE, children: ROWS },
});

export const WithoutHeading = meta.story({
  args: { card: { ...ON_GRIMOIRES_PAGE, heading: false }, children: ROWS },
});
