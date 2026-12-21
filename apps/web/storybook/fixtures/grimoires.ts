import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import {
  NODE_ID,
  type OutlineNode,
  outlineSummary,
} from "@/shared/domain/essays/outline.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import type { PassagePin } from "@/shared/domain/passages/passage-pin-layout.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import { THESIS_ID } from "./passages.ts";

// Shared grimoire data for the stories of a grimoire's passage lists.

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
    list: TASKS_PASSAGE,
    contents: TASK_PASSAGE_TASKS,
    href: grimoirePath(THESIS_ID, TASKS_PASSAGE.id),
  },
  {
    list: ESSAY_PASSAGE,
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
