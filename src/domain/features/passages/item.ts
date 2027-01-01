import type { TallyDay } from "@/domain/features/tallies/tally.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { CHECK_OFF_DAY_FIELDS } from "@/server/features/passages/item-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

/** A day on which someone checked off the item, and how many times. */
type CheckOffDay = Row<typeof CHECK_OFF_DAY_FIELDS>;

/** Everything that has been done for an item, oldest first. */
interface ItemHistory {
  /** The day that it was added, or became a habit. */
  readonly since: LocalDate;
  readonly checkOffs: readonly CheckOffDay[];
  readonly totals: readonly TallyDay[];
}

export type { CheckOffDay, ItemHistory };
