import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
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
import { LIFE_ID, RECURRING_TASK, TASKS, THESIS_ID } from "./passages.ts";

// The pinned grimoires, their passages, and a search's matches, for the
// stories of the Grimoires page and its parts.

const LIFE_TASKS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000711"),
  name: "Tasks",
});

const MATCH_TASK_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000721");

// The first of these has the word that the search looks for.
const THESIS_CONTENTS: readonly Task[] = [
  sampleTask({
    id: MATCH_TASK_ID,
    text: "Revise chapter two introduction argument",
    taskNumber: 1,
  }),
  RECURRING_TASK,
];

const LIFE_CONTENTS: readonly Task[] = [
  sampleTask({
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000723"),
    text: "Renew library card",
    taskNumber: 1,
  }),
];

const THESIS_TASKS_SUMMARY: PassageSummary = {
  passage: TASKS,
  content: { kind: "list", contents: THESIS_CONTENTS },
  href: grimoirePath(THESIS_ID, TASKS.id),
};

const FOLIOS: readonly GrimoireFolio[] = [
  {
    id: LIFE_ID,
    passages: [
      {
        passage: LIFE_TASKS,
        content: { kind: "list", contents: LIFE_CONTENTS },
        href: grimoirePath(LIFE_ID, LIFE_TASKS.id),
      },
    ],
    defaultPassages: [LIFE_TASKS.id],
    tallies: undefined,
  },
  {
    id: THESIS_ID,
    passages: [THESIS_TASKS_SUMMARY],
    defaultPassages: [TASKS.id],
    tallies: undefined,
  },
];

const GRIMOIRE_PINS: readonly GrimoirePin[] = [
  { id: LIFE_ID, row: 0, shownPassageIds: null },
  { id: THESIS_ID, row: 0, shownPassageIds: null },
];

const FOUND: GrimoireSearch = {
  grimoires: [],
  passages: [
    {
      grimoire: {
        id: THESIS_ID,
        name: "Thesis",
        status: "active",
        sharing: { kind: "shared" },
      },
      passage: TASKS,
      matches: [MATCH_TASK_ID],
      contents: THESIS_CONTENTS,
      tallies: undefined,
      moveGrimoires: [],
    },
  ],
};

export { FOLIOS, FOUND, GRIMOIRE_PINS };
