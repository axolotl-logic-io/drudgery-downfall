import { fn } from "storybook/test";
import { AllPassagesTable } from "@/client/features/grimoires/all-passages-table.tsx";
import { GrimoireOverview } from "@/client/features/grimoires/grimoire-folio.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  NODE_ID,
  type OutlineNode,
  outlineSummary,
} from "@/shared/domain/essays/outline.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import type { PassagePin } from "@/shared/domain/passages/passage-pin-layout.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import preview from "../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000501");
const TODAY = "2026-04-12";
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

const DEADLINES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000513"),
  name: "Deadlines",
  type: "date",
  position: 2,
  version: 1,
};

const NOTES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000514"),
  name: "Field Notes",
  type: "quick-note",
  position: 3,
  version: 1,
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

const TASK_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000531"),
    text: "Revise introduction thesis sentence",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000532"),
    text: "Draft 300 words daily",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
];

const DEADLINE_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000541"),
    text: "Send full draft to committee",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: "2026-04-18",
    createdAt: CREATED_AT,
  },
];

const PASSAGES: readonly PassageSummary[] = [
  {
    list: TASKS_PASSAGE,
    contents: TASK_SPELLS,
    href: grimoirePath(THESIS_ID, TASKS_PASSAGE.id),
  },
  {
    list: ESSAY_PASSAGE,
    contents: [],
    href: grimoirePath(THESIS_ID, ESSAY_PASSAGE.id),
    essay: outlineSummary(ESSAY_NODES),
  },
  {
    list: DEADLINES_PASSAGE,
    contents: DEADLINE_SPELLS,
    href: grimoirePath(THESIS_ID, DEADLINES_PASSAGE.id),
  },
  {
    list: NOTES_PASSAGE,
    contents: [],
    href: grimoirePath(THESIS_ID, NOTES_PASSAGE.id),
  },
];

const PINS: readonly PassagePin[] = [
  { id: TASKS_PASSAGE.id, row: 0 },
  { id: ESSAY_PASSAGE.id, row: 0 },
  { id: DEADLINES_PASSAGE.id, row: 1 },
];

const pinPassage = fn();

const meta = preview.meta({
  title: "Features/Grimoires/Grimoire Overview",
  component: GrimoireOverview,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    questId: THESIS_ID,
    passages: PASSAGES,
    pins: PINS,
    tallies: undefined,
    newPassageZotero: undefined,
    today: TODAY,
  },
});

export const NothingPinned = meta.story({
  args: {
    questId: THESIS_ID,
    passages: PASSAGES,
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
    today: TODAY,
  },
});

export const EmptyGrimoire = meta.story({
  args: {
    questId: THESIS_ID,
    passages: [],
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
    today: TODAY,
  },
});

export const AllPassages = meta.story({
  render: () => (
    <AllPassagesTable
      newPassage={<Button variant="secondary">New passage</Button>}
      onPin={pinPassage}
      passages={PASSAGES}
      pins={PINS.map(({ id }) => id)}
      today={TODAY}
    />
  ),
});
