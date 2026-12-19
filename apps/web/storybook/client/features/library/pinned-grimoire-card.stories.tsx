import { fn } from "storybook/test";
import { PinnedGrimoireCard } from "@/client/features/library/pinned-grimoire-card.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import type { LibraryEntry } from "@/shared/domain/library/library-data.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { LibraryFolio } from "@/shared/presentation/library/library-folios.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000751");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000752");
const TODAY = "2026-04-12";
const CREATED_AT = new Date("2026-03-10T10:00:00Z");

const TASKS_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000761"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 3,
};

const DEADLINES_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000762"),
  name: "Deadlines",
  type: "date",
  position: 1,
  version: 1,
};

const TASK_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000771"),
    text: "Tighten chapter two conclusion",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000772"),
    text: "Write 300 words daily",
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
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000773"),
    text: "Submit seminar response paper",
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: "2026-04-16",
    createdAt: CREATED_AT,
  },
];

const THESIS_TASKS_SUMMARY: PassageSummary = {
  list: TASKS_PASSAGE,
  contents: TASK_SPELLS,
  href: grimoirePath(THESIS_ID, TASKS_PASSAGE.id),
};

const THESIS_DEADLINES_SUMMARY: PassageSummary = {
  list: DEADLINES_PASSAGE,
  contents: DEADLINE_SPELLS,
  href: grimoirePath(THESIS_ID, DEADLINES_PASSAGE.id),
};

const THESIS_ENTRY: LibraryEntry = {
  quest: {
    id: THESIS_ID,
    name: "Thesis",
    createdAt: CREATED_AT,
    status: "active",
    life: false,
    sharing: { kind: "shared" },
  },
  lastActive: new Date("2026-04-12T08:00:00Z"),
  openTasks: 2,
  passageCount: 2,
  activity: "Today",
  resting: false,
};

const THESIS_FOLIO: LibraryFolio = {
  id: THESIS_ID,
  passages: [THESIS_TASKS_SUMMARY, THESIS_DEADLINES_SUMMARY],
  defaultPassages: [TASKS_PASSAGE.id],
  today: TODAY,
  tallies: undefined,
};

const LIFE_ENTRY: LibraryEntry = {
  quest: {
    id: LIFE_ID,
    name: "Life",
    createdAt: CREATED_AT,
    status: "active",
    life: true,
    sharing: { kind: "private" },
  },
  lastActive: new Date("2026-04-12T08:00:00Z"),
  openTasks: 0,
  passageCount: 1,
  activity: "Today",
  resting: false,
};

const meta = preview.meta({
  title: "Features/Library/Pinned Grimoire Card",
  component: PinnedGrimoireCard,
  parameters: {
    layout: "padded",
  },
  args: {
    onPin: fn(),
    onShow: fn(),
  },
});

export const SinglePassage = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    selected: null,
    shown: [THESIS_TASKS_SUMMARY],
  },
});

export const PairedPassages = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    selected: [TASKS_PASSAGE.id, DEADLINES_PASSAGE.id],
    shown: [THESIS_TASKS_SUMMARY, THESIS_DEADLINES_SUMMARY],
  },
});

export const LifeGrimoireEmpty = meta.story({
  args: {
    entry: LIFE_ENTRY,
    folio: undefined,
    selected: [],
    shown: [],
  },
});
