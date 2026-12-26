import { z } from "zod";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type {
  TALLY_DAY_FIELDS,
  TALLY_FIELDS,
} from "@/server/features/tallies/tally-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "@/shared/constants/tallies.ts";

const DECIMAL = new RegExp(
  `^[-+]?(?:\\d{1,${AMOUNT_WHOLE_DIGITS}}(?:\\.\\d{0,${AMOUNT_DECIMAL_PLACES}})?|\\.\\d{1,${AMOUNT_DECIMAL_PLACES}})$`,
  "u",
);
const LEADING_PLUS = /^\+/u;

const TALLY_AMOUNT = z
  .string()
  .trim()
  .regex(DECIMAL)
  .transform((value) => value.replace(LEADING_PLUS, ""));

type TallyDay = Row<typeof TALLY_DAY_FIELDS>;

type Tally = Row<typeof TALLY_FIELDS> & {
  readonly days: readonly TallyDay[];
  readonly sum: string;
};

interface TallyGrimoire {
  readonly today: LocalDate;
  readonly tallies: readonly Tally[];
}

type TallyChange =
  | { readonly kind: "increment"; readonly amount: string }
  | {
      readonly kind: "undo-increment";
      readonly date: LocalDate;
      readonly amount: string;
    }
  | { readonly kind: "set"; readonly date: LocalDate; readonly total: string };

interface SavedTallyDay extends SavedAction {
  readonly date: LocalDate;
}

export type { SavedTallyDay, Tally, TallyChange, TallyDay, TallyGrimoire };
export { TALLY_AMOUNT };
