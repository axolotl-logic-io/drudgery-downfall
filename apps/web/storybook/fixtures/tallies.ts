import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { Tally } from "@/shared/domain/tallies/tally.ts";

// Shared tally data for the stories of a tally's parts: its card and its
// preview and amount form.

const TALLY_LIST_ID = PASSAGE_ID.parse("44444444-4444-4444-8444-444444444401");
const TALLY_TODAY: LocalDate = "2026-12-19";

const SEVEN_DAY_TALLY: Tally = {
  id: SPELL_ID.parse("44444444-4444-4444-8444-444444444411"),
  listId: TALLY_LIST_ID,
  text: "Words drafted",
  sum: "3450",
  days: [
    { date: "2026-12-13", total: "420" },
    { date: "2026-12-14", total: "680" },
    { date: "2026-12-15", total: "0" },
    { date: "2026-12-16", total: "910" },
    { date: "2026-12-17", total: "540" },
    { date: "2026-12-18", total: "300" },
    { date: TALLY_TODAY, total: "600" },
  ],
};

const FRACTIONAL_TALLY: Tally = {
  id: SPELL_ID.parse("44444444-4444-4444-8444-444444444412"),
  listId: TALLY_LIST_ID,
  text: "Hours of archive reading",
  sum: "6.25",
  days: [
    { date: "2026-12-15", total: "1.5" },
    { date: "2026-12-17", total: "2.25" },
    { date: "2026-12-18", total: "-0.5" },
    { date: TALLY_TODAY, total: "3" },
  ],
};

const FRESH_TALLY: Tally = {
  id: SPELL_ID.parse("44444444-4444-4444-8444-444444444413"),
  listId: TALLY_LIST_ID,
  text: "Field sketches",
  sum: "0",
  days: [],
};

export {
  FRACTIONAL_TALLY,
  FRESH_TALLY,
  SEVEN_DAY_TALLY,
  TALLY_LIST_ID,
  TALLY_TODAY,
};
