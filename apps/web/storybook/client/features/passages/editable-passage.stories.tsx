import type { Route } from "next";
import { fn } from "storybook/test";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  EVERY_DAY,
  WEEKDAYS,
} from "@/shared/domain/activities/activity-hours.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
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

const PROPHECIES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000312"),
  name: "Deadlines",
  type: "date",
  position: 1,
  version: 2,
};

const TALLIES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000313"),
  name: "Writing Counts",
  type: "tally",
  position: 2,
  version: 1,
};

const NOTES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000314"),
  name: "Field Notes",
  type: "quick-note",
  position: 3,
  version: 3,
};

const PLAIN_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000315"),
  name: "Reading Shelf",
  type: "plain",
  position: 4,
  version: 1,
};

const SCHEDULE_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000316"),
  name: "Week",
  type: "schedule",
  position: 5,
  version: 3,
};

const MOVE_GRIMOIRES: readonly MoveGrimoire[] = [
  {
    id: THESIS_GRIMOIRE_ID,
    name: "Thesis",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 6,
    today: TODAY,
    passages: [
      TASKS_PASSAGE,
      PROPHECIES_PASSAGE,
      TALLIES_PASSAGE,
      NOTES_PASSAGE,
      PLAIN_PASSAGE,
    ],
  },
  {
    id: LIFE_GRIMOIRE_ID,
    name: "Life",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 3,
    today: TODAY,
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

const TASK_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000331"),
    text: "Tighten the opening argument in section two",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000332"),
    text: "Write 300 words before noon",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000333"),
    text: "Send weekly progress note to adviser",
    taskNumber: 3,
    checkedOff: true,
    recurring: true,
    cadence: "weekly",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000334"),
    text: "Verify citation page numbers for chapter one",
    taskNumber: 4,
    checkedOff: true,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
];

const PROPHECY_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000341"),
    text: "Submit chapter two draft to committee",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: "2026-04-15",
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000342"),
    text: "Department colloquium rehearsal",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: "2026-04-22",
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000343"),
    text: "Prospectus signed by chair",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: "2026-04-04",
    createdAt: CREATED_AT,
  },
];

const WORDS_TALLY_ID = SPELL_ID.parse("00000000-0000-4000-8000-000000000351");
const PAGES_TALLY_ID = SPELL_ID.parse("00000000-0000-4000-8000-000000000352");

const TALLY_SPELLS: readonly Spell[] = [
  {
    id: WORDS_TALLY_ID,
    text: "Draft words",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: PAGES_TALLY_ID,
    text: "Annotated pages",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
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

const NOTE_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000361"),
    text: "Notice how the archive catalog separates parish registers from municipal ledgers after 1842.",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: new Date("2026-04-10T09:15:00Z"),
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000362"),
    text: "Check whether the second edition footnote clarifies the translator's emendation.",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: new Date("2026-04-11T16:40:00Z"),
  },
];

const PLAIN_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000371"),
    text: "Ann Blair — Too Much to Know",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000372"),
    text: "Anthony Grafton — The Footnote: A Curious History",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
];

function activity(
  idSuffix: string,
  text: string,
  plan: NonNullable<Spell["activity"]>,
): Spell {
  return {
    id: SPELL_ID.parse(`00000000-0000-4000-8000-00000000038${idSuffix}`),
    text,
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
    activity: plan,
  };
}

// Morning chores from 8:00 AM to 12:00 PM, work tasks from 12:00 PM to
// 8:00 PM on weekdays, and relaxation from 8:00 PM to 11:59 PM.
const SCHEDULE_SPELLS: readonly Spell[] = [
  activity("1", "Morning chores", {
    days: [...EVERY_DAY],
    startMinute: 480,
    endMinute: 720,
    color: 0,
    passageIds: [],
  }),
  activity("2", "Work tasks", {
    days: [...WEEKDAYS],
    startMinute: 720,
    endMinute: 1200,
    color: 1,
    passageIds: [TASKS_PASSAGE.id],
  }),
  activity("3", "Relaxation", {
    days: [...EVERY_DAY],
    startMinute: 1200,
    endMinute: 1439,
    color: 2,
    passageIds: [],
  }),
];

const PINNED_HREF: Route = `/grimoires/${THESIS_GRIMOIRE_ID}/${TASKS_PASSAGE.id}`;
const PINNED_SCHEDULE_HREF: Route = `/grimoires/${THESIS_GRIMOIRE_ID}/${SCHEDULE_PASSAGE.id}`;

const meta = preview.meta({
  title: "Features/Passages/Editable Passage",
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
    contents: TASK_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
  },
});

export const Prophecies = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: PROPHECIES_PASSAGE,
    contents: PROPHECY_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
  },
});

export const Tallies = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: TALLIES_PASSAGE,
    contents: TALLY_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    tallies: TALLIES,
    today: TODAY,
  },
});

export const Notes = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: NOTES_PASSAGE,
    contents: NOTE_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
  },
});

export const Plain = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: PLAIN_PASSAGE,
    contents: PLAIN_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
  },
});

export const Schedule = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: SCHEDULE_PASSAGE,
    contents: SCHEDULE_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
  },
});

export const EmptySchedule = meta.story({
  args: {
    view: "page",
    questId: THESIS_GRIMOIRE_ID,
    list: SCHEDULE_PASSAGE,
    contents: [],
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
  },
});

export const PinnedSchedule = meta.story({
  args: {
    view: "pinned",
    questId: THESIS_GRIMOIRE_ID,
    list: SCHEDULE_PASSAGE,
    contents: SCHEDULE_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
    href: PINNED_SCHEDULE_HREF,
    onPin: fn(),
  },
});

export const PinnedCard = meta.story({
  args: {
    view: "pinned",
    questId: THESIS_GRIMOIRE_ID,
    list: TASKS_PASSAGE,
    contents: TASK_SPELLS,
    moveGrimoires: MOVE_GRIMOIRES,
    today: TODAY,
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
    today: TODAY,
  },
});
