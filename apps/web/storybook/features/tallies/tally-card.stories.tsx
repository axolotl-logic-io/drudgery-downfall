import { fn } from "storybook/test";
import { TallyCard } from "@/client/features/tallies/tally-card.tsx";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import preview from "../../../.storybook/preview.tsx";

const LIST_ID = PASSAGE_ID.parse("44444444-4444-4444-8444-444444444401");
const TODAY: LocalDate = "2026-12-19";

const meta = preview.meta({
  title: "Features/Tallies/Tally Card",
  component: TallyCard,
  tags: ["autodocs"],
  args: {
    today: TODAY,
    busy: false,
    changes: {
      increment: fn(),
      setToday: fn(),
    },
  },
});

export const SevenDayHistory = meta.story({
  args: {
    tally: {
      id: SPELL_ID.parse("44444444-4444-4444-8444-444444444411"),
      listId: LIST_ID,
      text: "Words drafted",
      sum: "3450",
      days: [
        { date: "2026-12-13", total: "420" },
        { date: "2026-12-14", total: "680" },
        { date: "2026-12-15", total: "0" },
        { date: "2026-12-16", total: "910" },
        { date: "2026-12-17", total: "540" },
        { date: "2026-12-18", total: "300" },
        { date: TODAY, total: "600" },
      ],
    },
  },
});

export const FractionalAndNegative = meta.story({
  args: {
    tally: {
      id: SPELL_ID.parse("44444444-4444-4444-8444-444444444412"),
      listId: LIST_ID,
      text: "Hours of archive reading",
      sum: "6.25",
      days: [
        { date: "2026-12-15", total: "1.5" },
        { date: "2026-12-17", total: "2.25" },
        { date: "2026-12-18", total: "-0.5" },
        { date: TODAY, total: "3" },
      ],
    },
  },
});

export const FreshTally = meta.story({
  args: {
    tally: {
      id: SPELL_ID.parse("44444444-4444-4444-8444-444444444413"),
      listId: LIST_ID,
      text: "Field sketches",
      sum: "0",
      days: [],
    },
  },
});
