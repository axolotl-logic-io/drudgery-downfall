import { Grimoires } from "@/client/features/grimoires/grimoires.tsx";
import type { GrimoirePin } from "@/shared/contracts/grimoires/grimoire-pin.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";
import type {
  GrimoireFolio,
  GrimoireSearchMatch,
} from "@/shared/presentation/grimoires/grimoire-folios.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  CREATED_AT,
  ENTRIES,
  LIFE_ID,
} from "../../../fixtures/grimoire-entries.ts";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const TODAY = "2026-04-12";

const LIFE_TASKS: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000711"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 2,
};

const THESIS_TASKS: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000712"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 5,
};

const THESIS_NOTES: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000713"),
  name: "Field Notes",
  type: "quick-note",
  position: 1,
  version: 1,
};

const MATCH_TASK_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000721");

const THESIS_CONTENTS: readonly Task[] = [
  {
    id: MATCH_TASK_ID,
    text: "Revise chapter two introduction argument",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000722"),
    text: "Write 300 words daily",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
];

const LIFE_CONTENTS: readonly Task[] = [
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000723"),
    text: "Renew library card",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
];

const THESIS_TASKS_SUMMARY: PassageSummary = {
  list: THESIS_TASKS,
  contents: THESIS_CONTENTS,
  href: grimoirePath(THESIS_ID, THESIS_TASKS.id),
};

const FOLIOS: readonly GrimoireFolio[] = [
  {
    id: LIFE_ID,
    passages: [
      {
        list: LIFE_TASKS,
        contents: LIFE_CONTENTS,
        href: grimoirePath(LIFE_ID, LIFE_TASKS.id),
      },
    ],
    defaultPassages: [LIFE_TASKS.id],
    today: TODAY,
    tallies: undefined,
  },
  {
    id: THESIS_ID,
    passages: [
      THESIS_TASKS_SUMMARY,
      {
        list: THESIS_NOTES,
        contents: [],
        href: grimoirePath(THESIS_ID, THESIS_NOTES.id),
      },
    ],
    defaultPassages: [THESIS_TASKS.id],
    today: TODAY,
    tallies: undefined,
  },
];

const PINS: readonly GrimoirePin[] = [
  { id: LIFE_ID, row: 0, shownPassageIds: null },
  { id: THESIS_ID, row: 0, shownPassageIds: null },
];

const MATCHES: readonly GrimoireSearchMatch[] = [
  {
    quest: {
      id: THESIS_ID,
      name: "Thesis",
      shared: true,
      life: false,
    },
    listId: THESIS_TASKS.id,
    passage: {
      id: THESIS_TASKS.id,
      name: THESIS_TASKS.name,
      type: "task",
      quest: {
        id: THESIS_ID,
        name: "Thesis",
        shared: true,
        life: false,
      },
      size: 2,
    },
    folio: THESIS_TASKS_SUMMARY,
    matches: [MATCH_TASK_ID],
    today: TODAY,
    tallies: undefined,
    moveGrimoires: [],
  },
];

const meta = preview.meta({
  component: Grimoires,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    entries: ENTRIES,
    pins: PINS,
    folios: FOLIOS,
    query: "",
    matches: [],
  },
});

export const SearchMatches = meta.story({
  args: {
    entries: ENTRIES,
    pins: PINS,
    folios: FOLIOS,
    query: "chapter",
    matches: MATCHES,
  },
});

export const NoSearchMatches = meta.story({
  args: {
    entries: ENTRIES,
    pins: PINS,
    folios: FOLIOS,
    query: "constellation",
    matches: [],
  },
});
