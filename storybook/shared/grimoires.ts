import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import { outlineSummary } from "@/util/features/essays/outline.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { NODES } from "./essays.ts";
import { TASK_PASSAGE_TASKS, TASKS, THESIS_ID } from "./passages.ts";

// Shared grimoire data for the stories of a grimoire's passages.

const ESSAY_PASSAGE: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000512"),
  name: "Chapter Two Draft",
  type: "essay",
});

const PASSAGES: readonly PassageSummary[] = [
  {
    passage: TASKS,
    content: { kind: "list", contents: TASK_PASSAGE_TASKS },
    href: grimoirePath(THESIS_ID, TASKS.id),
  },
  {
    passage: ESSAY_PASSAGE,
    href: grimoirePath(THESIS_ID, ESSAY_PASSAGE.id),
    content: { kind: "essay", essay: outlineSummary(NODES) },
  },
];

const PASSAGE_PINS: readonly PassagePin[] = [
  { id: TASKS.id, row: 0 },
  { id: ESSAY_PASSAGE.id, row: 0 },
];

export { PASSAGE_PINS, PASSAGES };
