// Tallies: the tasks of a tally passage, each a running count of something,
// such as words written or mantras recited. A tally has a total on each date in
// its grimoire owner's time zone (src/server/shared/db/grimoire-today.ts), and
// its total is the sum of every date's. Amounts may be fractional or negative.
// It imports only types from the server, because the browser checks and shows
// amounts too.
import { z } from "zod";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type {
  TALLY_DAY_FIELDS,
  TALLY_FIELDS,
} from "@/server/features/tallies/tally-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// A decimal as a person types it: at most 12 digits before the point and 6
// after, with an optional sign, as a day's total is stored.
const DECIMAL = /^[-+]?(?:\d{1,12}(?:\.\d{0,6})?|\.\d{1,6})$/u;
const LEADING_PLUS = /^\+/u;

// An amount, kept as its decimal text so no digit is lost on the way to the
// database.
const TALLY_AMOUNT = z
  .string()
  .trim()
  .regex(DECIMAL)
  .transform((value) => value.replace(LEADING_PLUS, ""));

// A tally's total on a date.
type TallyDay = Row<typeof TALLY_DAY_FIELDS>;

// A tally as it is shown: its task and passage, its totals on the dates it
// shows, and the sum of all its totals.
type Tally = Row<typeof TALLY_FIELDS> & {
  readonly days: readonly TallyDay[];
  readonly sum: string;
};

// A grimoire's tallies, with the grimoire's today, which a tally's increments
// add to.
interface TallyGrimoire {
  readonly grimoire: { readonly id: GrimoireId; readonly name: string };
  readonly today: LocalDate;
  readonly tallies: readonly Tally[];
}

// Changes to a tally, as its passage runs them. Each shows at once, and refused
// runs when the server refuses it.
interface TallyChanges {
  readonly increment: (amount: string, refused: () => void) => void;
  readonly setToday: (total: string, refused: () => void) => void;
}

// A change to a tally: an amount added to its total on its grimoire's today, or
// a new total on one of its dates.
type TallyChange =
  | { readonly kind: "increment"; readonly amount: string }
  | { readonly kind: "set"; readonly date: LocalDate; readonly total: string };

export type { Tally, TallyChange, TallyChanges, TallyDay, TallyGrimoire };
export { TALLY_AMOUNT };
