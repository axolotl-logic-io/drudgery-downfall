import type { GrimoireFolio } from "@/components/features/grimoires/grimoire-folios.ts";
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import type { GrimoirePin } from "@/domain/features/grimoires/grimoire-pin.ts";
import type { GrimoireSearch } from "@/domain/features/grimoires/grimoire-search.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { CREATED_AT, LIFE_ID } from "./grimoire-entries.ts";
import { THESIS_ID } from "./passages.ts";

// The pinned grimoires, their passages, and a search's matches, for the
// stories of the Grimoires page and its parts.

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

const MATCH_TASK_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000721");

const THESIS_CONTENTS: readonly Task[] = [
  {
    id: MATCH_TASK_ID,
    text: "Revise chapter two introduction argument",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000722"),
    text: "Write 300 words daily",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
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
    tallies: undefined,
  },
  {
    id: THESIS_ID,
    passages: [THESIS_TASKS_SUMMARY],
    defaultPassages: [THESIS_TASKS.id],
    tallies: undefined,
  },
];

const PINS: readonly GrimoirePin[] = [
  { id: LIFE_ID, row: 0, shownPassageIds: null },
  { id: THESIS_ID, row: 0, shownPassageIds: null },
];

const FOUND: GrimoireSearch = {
  grimoires: [],
  passages: [
    {
      quest: {
        id: THESIS_ID,
        name: "Thesis",
        life: false,
        status: "active",
        sharing: { kind: "shared" },
      },
      list: THESIS_TASKS,
      matches: [MATCH_TASK_ID],
      contents: THESIS_CONTENTS,
      tallies: undefined,
      moveGrimoires: [],
    },
  ],
};

export { FOLIOS, FOUND, PINS };
