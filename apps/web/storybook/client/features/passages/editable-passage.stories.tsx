import type { Route } from "next";
import { fn } from "storybook/test";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_GRIMOIRE_ID = GRIMOIRE_ID.parse(
  "00000000-0000-4000-8000-000000000301",
);
const LIFE_GRIMOIRE_ID = GRIMOIRE_ID.parse(
  "00000000-0000-4000-8000-000000000302",
);
const TODAY = "2026-04-12";
const CREATED_AT = new Date("2026-04-01T14:00:00Z");

const TASKS_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000311"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 4,
};

const TALLIES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000313"),
  name: "Writing Counts",
  type: "tally",
  position: 2,
  version: 1,
};

const MOVE_GRIMOIRES: readonly MoveGrimoire[] = [
  {
    id: THESIS_GRIMOIRE_ID,
    name: "Thesis",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 6,
    passages: [TASKS_PASSAGE, TALLIES_PASSAGE],
  },
  {
    id: LIFE_GRIMOIRE_ID,
    name: "Life",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 3,
    passages: [
      {
        id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000321"),
        name: "Inbox",
        type: "task",
        position: 0,
        version: 1,
      },
    ],
  },
];

const TASK_PASSAGE_TASKS: readonly Task[] = [
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000331"),
    text: "Tighten the opening argument in section two",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000332"),
    text: "Write 300 words before noon",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000333"),
    text: "Send weekly progress note to adviser",
    taskNumber: 3,
    checkedOff: true,
    recurring: true,
    cadence: "weekly",
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000334"),
    text: "Verify citation page numbers for chapter one",
    taskNumber: 4,
    checkedOff: true,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
];

const WORDS_TALLY_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000351");
const PAGES_TALLY_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000352");

const TALLY_TASKS: readonly Task[] = [
  {
    id: WORDS_TALLY_ID,
    text: "Draft words",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
  {
    id: PAGES_TALLY_ID,
    text: "Annotated pages",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
];

const TALLIES: TallyGrimoire = {
  quest: { id: THESIS_GRIMOIRE_ID, name: "Thesis" },
  today: TODAY,
  tallies: [
    {
      id: WORDS_TALLY_ID,
      listId: TALLIES_PASSAGE.id,
      text: "Draft words",
      sum: "4280",
      days: [
        { date: "2026-04-06", total: "450" },
        { date: "2026-04-07", total: "620" },
        { date: "2026-04-08", total: "0" },
        { date: "2026-04-09", total: "810" },
        { date: "2026-04-10", total: "740" },
        { date: "2026-04-11", total: "920" },
        { date: TODAY, total: "740" },
      ],
    },
    {
      id: PAGES_TALLY_ID,
      listId: TALLIES_PASSAGE.id,
      text: "Annotated pages",
      sum: "34",
      days: [
        { date: "2026-04-06", total: "5" },
        { date: "2026-04-07", total: "4" },
        { date: "2026-04-08", total: "6" },
        { date: "2026-04-09", total: "0" },
        { date: "2026-04-10", total: "8" },
        { date: "2026-04-11", total: "5" },
        { date: TODAY, total: "6" },
      ],
    },
  ],
};

const PINNED_HREF: Route = `/grimoires/${THESIS_GRIMOIRE_ID}/${TASKS_PASSAGE.id}`;

const meta = preview.meta({
  component: EditablePassage,
  parameters: {
    layout: "padded",
  },
});

export const Tasks = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: TASKS_PASSAGE,
    contents: TASK_PASSAGE_TASKS,
    moveGrimoires: MOVE_GRIMOIRES,
  },
});

export const Tallies = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: TALLIES_PASSAGE,
    contents: TALLY_TASKS,
    moveGrimoires: MOVE_GRIMOIRES,
    tallies: TALLIES,
  },
});

export const PinnedCard = meta.story({
  args: {
    view: "pinned",
    questId: THESIS_GRIMOIRE_ID,
    list: TASKS_PASSAGE,
    contents: TASK_PASSAGE_TASKS,
    moveGrimoires: MOVE_GRIMOIRES,
    href: PINNED_HREF,
    onPin: fn(),
  },
});

export const Empty = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: TASKS_PASSAGE,
    contents: [],
    moveGrimoires: MOVE_GRIMOIRES,
  },
});
