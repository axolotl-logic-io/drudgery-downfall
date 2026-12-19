import { fn } from "storybook/test";
import { GrimoireSeal } from "@/client/features/library/grimoire-seal.tsx";
import { Library } from "@/client/features/library/library.tsx";
import {
  GrimoireMarks,
  LibraryRows,
} from "@/client/features/library/library-rows.tsx";
import type { LibraryPin } from "@/shared/contracts/library/library-pin.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/shared/domain/ids.ts";
import type { LibraryEntry } from "@/shared/domain/library/library-data.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type {
  LibraryFolio,
  LibraryMatch,
} from "@/shared/presentation/library/library-folios.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import preview from "../../../.storybook/preview.tsx";

const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000701");
const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000702");
const SEMINAR_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000703");
const ARCHIVE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000704");
const TODAY = "2026-04-12";
const CREATED_AT = new Date("2026-03-01T12:00:00Z");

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

const MATCH_SPELL_ID = SPELL_ID.parse("00000000-0000-4000-8000-000000000721");

const THESIS_SPELLS: readonly Spell[] = [
  {
    id: MATCH_SPELL_ID,
    text: "Revise chapter two introduction argument",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000722"),
    text: "Write 300 words daily",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    day: null,
    createdAt: CREATED_AT,
  },
];

const LIFE_SPELLS: readonly Spell[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000723"),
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
  contents: THESIS_SPELLS,
  href: grimoirePath(THESIS_ID, THESIS_TASKS.id),
};

const ENTRIES: readonly LibraryEntry[] = [
  {
    quest: {
      id: LIFE_ID,
      name: "Life",
      createdAt: CREATED_AT,
      status: "active",
      life: true,
      sharing: { kind: "private" },
    },
    lastActive: new Date("2026-04-12T08:00:00Z"),
    openTasks: 1,
    passageCount: 2,
    activity: "Today",
    resting: false,
  },
  {
    quest: {
      id: THESIS_ID,
      name: "Thesis",
      createdAt: CREATED_AT,
      status: "active",
      life: false,
      sharing: { kind: "shared" },
    },
    lastActive: new Date("2026-04-11T19:00:00Z"),
    openTasks: 2,
    passageCount: 4,
    activity: "Yesterday",
    resting: false,
  },
  {
    quest: {
      id: SEMINAR_ID,
      name: "Autumn Seminar",
      createdAt: new Date("2025-11-01T12:00:00Z"),
      status: "active",
      life: false,
      sharing: { kind: "joined", owner: "Ada Lovelace" },
    },
    lastActive: new Date("2026-01-14T12:00:00Z"),
    openTasks: 0,
    passageCount: 3,
    activity: "3 months ago",
    resting: true,
  },
  {
    quest: {
      id: ARCHIVE_ID,
      name: "Old Drafts",
      createdAt: new Date("2025-06-01T12:00:00Z"),
      status: "deleted",
      life: false,
      sharing: { kind: "private" },
    },
    lastActive: new Date("2025-09-10T12:00:00Z"),
    openTasks: 0,
    passageCount: 1,
    activity: "7 months ago",
    resting: true,
  },
];

const FOLIOS: readonly LibraryFolio[] = [
  {
    id: LIFE_ID,
    passages: [
      {
        list: LIFE_TASKS,
        contents: LIFE_SPELLS,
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

const PINS: readonly LibraryPin[] = [
  { id: LIFE_ID, row: 0, shownPassageIds: null },
  { id: THESIS_ID, row: 0, shownPassageIds: null },
];

const MATCHES: readonly LibraryMatch[] = [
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
    matches: [MATCH_SPELL_ID],
    today: TODAY,
    tallies: undefined,
    moveGrimoires: [],
  },
];

const ROWS_HEADING = "library-rows-heading";
const pinGrimoire = fn();

const PINNED_GRIMOIRES: ReadonlySet<GrimoireId> = new Set([THESIS_ID]);

const meta = preview.meta({
  title: "Features/Library/Library",
  component: Library,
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

export const Rows = meta.story({
  render: () => (
    <div>
      <h2 id={ROWS_HEADING}>Every grimoire</h2>
      <LibraryRows
        entries={ENTRIES}
        headingId={ROWS_HEADING}
        onPin={pinGrimoire}
        pinned={PINNED_GRIMOIRES}
      />
    </div>
  ),
});

export const Marks = meta.story({
  render: () => (
    <ul className="flex flex-col gap-2">
      {ENTRIES.map((entry) => (
        <li className="flex items-center gap-2" key={entry.quest.id}>
          <GrimoireMarks entry={entry} />
          {entry.quest.name}
        </li>
      ))}
    </ul>
  ),
});

export const Seals = meta.story({
  render: () => (
    <div className="flex gap-3">
      <GrimoireSeal quest={{ life: true, name: "Life" }} />
      <GrimoireSeal quest={{ life: false, name: "Thesis" }} />
      <GrimoireSeal
        quest={{ life: false, name: "Autumn Seminar" }}
        resting={true}
      />
    </div>
  ),
});
