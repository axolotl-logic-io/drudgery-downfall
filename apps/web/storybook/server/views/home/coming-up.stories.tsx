import { ComingUp } from "@/server/views/home/coming-up.tsx";
import type { ComingDate } from "@/shared/contracts/passages/dates.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  COMING_DATES,
  DEADLINES,
  PROPHECIES,
  THESIS_ID,
  TODAY,
} from "../../../fixtures/passages.ts";

const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000802");
const FEW_COUNT = 3;
const NO_PROPHECIES_PASSAGES = { choices: [], defaultPassage: undefined };

const MANY_DATES: readonly ComingDate[] = [
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000841"),
    listId: DEADLINES.id,
    text: "Send the committee agenda",
    day: TODAY,
    today: TODAY,
    quest: { id: THESIS_ID, name: "Thesis" },
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000842"),
    listId: DEADLINES.id,
    text: "Submit chapter two draft to committee",
    day: "2026-04-15",
    today: TODAY,
    quest: { id: THESIS_ID, name: "Thesis" },
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000843"),
    listId: DEADLINES.id,
    text: "Pay the conference registration fee",
    day: "2026-04-18",
    today: TODAY,
    quest: { id: LIFE_ID, name: "Life" },
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000844"),
    listId: DEADLINES.id,
    text: "Colloquium rehearsal with the lab",
    day: "2026-04-22",
    today: TODAY,
    quest: { id: THESIS_ID, name: "Thesis" },
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000845"),
    listId: DEADLINES.id,
    text: "Renew library borrowing card",
    day: "2026-05-02",
    today: TODAY,
    quest: { id: LIFE_ID, name: "Life" },
  },
  {
    id: SPELL_ID.parse("00000000-0000-4000-8000-000000000846"),
    listId: DEADLINES.id,
    text: "Prospectus defense",
    day: "2026-06-01",
    today: TODAY,
    quest: { id: THESIS_ID, name: "Thesis" },
  },
];

// Home's Coming Up: the dates of today or later in the user's active
// grimoires, in day order, and the row that adds a prophecy.
const meta = preview.meta({
  title: "Views/Home/Coming Up",
  component: ComingUp,
  tags: ["autodocs"],
  args: { dates: COMING_DATES, passages: PROPHECIES },
});

export const OneDate = meta.story({});

export const Empty = meta.story({ args: { dates: [] } });

export const FewDates = meta.story({
  args: { dates: MANY_DATES.slice(0, FEW_COUNT) },
});

export const ManyDates = meta.story({ args: { dates: MANY_DATES } });

export const NoProphecyPassage = meta.story({
  args: { dates: [], passages: NO_PROPHECIES_PASSAGES },
});
