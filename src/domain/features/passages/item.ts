import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { CHECK_OFF_DAY_FIELDS } from "@/server/features/passages/item-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

/** A day on which someone checked off the item, and how many times. */
type CheckOffDay = Row<typeof CHECK_OFF_DAY_FIELDS>;

/** Every time that an item was checked off, oldest first. */
interface ItemHistory {
  /** The day that it was added, or became a habit. */
  readonly since: LocalDate;
  readonly checkOffs: readonly CheckOffDay[];
}

export type { CheckOffDay, ItemHistory };
