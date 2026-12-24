import type { Route } from "next";
import { fn } from "storybook/test";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
  TODAY,
} from "../../../shared/passages.ts";

const CREATED_AT = new Date("2026-04-01T14:00:00Z");

const TALLIES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000313"),
  name: "Writing Counts",
  type: "tally",
  position: 2,
  version: 1,
};

const CONTENTS: readonly Task[] = [
  ...TASK_PASSAGE_TASKS,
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
  grimoire: { id: THESIS_ID, name: "Thesis" },
  today: TODAY,
  tallies: [
    {
      id: WORDS_TALLY_ID,
      passageId: TALLIES_PASSAGE.id,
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
      passageId: TALLIES_PASSAGE.id,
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

const PINNED_HREF: Route = `/grimoires/${THESIS_ID}/${TASKS.id}`;

const meta = preview.meta({
  component: EditablePassage,
  parameters: {
    layout: "padded",
  },
});

export const Tasks = meta.story({
  args: {
    view: "page",
    grimoireId: THESIS_ID,
    passage: TASKS,
    contents: CONTENTS,
    moveGrimoires: MOVE_GRIMOIRES,
  },
});

export const Tallies = meta.story({
  args: {
    view: "page",
    grimoireId: THESIS_ID,
    passage: TALLIES_PASSAGE,
    contents: TALLY_TASKS,
    moveGrimoires: MOVE_GRIMOIRES,
    tallies: TALLIES,
  },
});

export const PinnedCard = meta.story({
  args: {
    view: "pinned",
    grimoireId: THESIS_ID,
    passage: TASKS,
    contents: CONTENTS,
    moveGrimoires: MOVE_GRIMOIRES,
    href: PINNED_HREF,
    onPin: fn(),
  },
});

export const Empty = meta.story({
  args: {
    view: "page",
    grimoireId: THESIS_ID,
    passage: TASKS,
    contents: [],
    moveGrimoires: MOVE_GRIMOIRES,
  },
});
