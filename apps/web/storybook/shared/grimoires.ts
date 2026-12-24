import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import { NODE_ID, type OutlineNode } from "@/domain/features/essays/outline.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { outlineSummary } from "@/util/features/essays/outline.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { THESIS_ID } from "./passages.ts";

// Shared grimoire data for the stories of a grimoire's passages.

const CREATED_AT = new Date("2026-04-02T12:00:00Z");

const TASKS_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000511"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 3,
};

const ESSAY_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000512"),
  name: "Chapter Two Draft",
  type: "essay",
  position: 1,
  version: 2,
};

const ESSAY_SECTION_ID = NODE_ID.parse("00000000-0000-4000-8000-000000000521");
const ESSAY_NODES: readonly OutlineNode[] = [
  {
    id: ESSAY_SECTION_ID,
    parentId: null,
    kind: "section",
    name: "Introduction",
  },
  {
    id: NODE_ID.parse("00000000-0000-4000-8000-000000000522"),
    parentId: ESSAY_SECTION_ID,
    kind: "paragraph",
    content:
      "Early modern compilers treated commonplace books as active workspaces rather than static warehouses of quotations.",
  },
];

const TASK_PASSAGE_TASKS: readonly Task[] = [
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000531"),
    text: "Revise introduction thesis sentence",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000532"),
    text: "Draft 300 words daily",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
];

const PASSAGES: readonly PassageSummary[] = [
  {
    passage: TASKS_PASSAGE,
    contents: TASK_PASSAGE_TASKS,
    href: grimoirePath(THESIS_ID, TASKS_PASSAGE.id),
  },
  {
    passage: ESSAY_PASSAGE,
    contents: [],
    href: grimoirePath(THESIS_ID, ESSAY_PASSAGE.id),
    essay: outlineSummary(ESSAY_NODES),
  },
];

const PINS: readonly PassagePin[] = [
  { id: TASKS_PASSAGE.id, row: 0 },
  { id: ESSAY_PASSAGE.id, row: 0 },
];

export { PASSAGES, PINS };
