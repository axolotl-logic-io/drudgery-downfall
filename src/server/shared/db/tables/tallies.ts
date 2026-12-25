import {
  date,
  index,
  numeric,
  pgTable,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
} from "#src/constants/features/tallies/tallies.ts";
import type { TaskId } from "#src/domain/features/passages/task.ts";
import type { GrimoireId } from "#src/domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";

// A tally's total on one date in its grimoire owner's time zone. A row is kept
// by its tally's task id without a foreign key, so removing the tally and
// undoing the removal brings its days back; reads join the task, so a removed
// tally's days are never shown.
const tallyDays = pgTable(
  "tally_days",
  {
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => grimoires.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").$type<TaskId>().notNull(),
    localDate: date("local_date", { mode: "string" }).notNull(),
    total: numeric("total", {
      precision: AMOUNT_WHOLE_DIGITS + AMOUNT_DECIMAL_PLACES,
      scale: AMOUNT_DECIMAL_PLACES,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("tally_days_task_id_local_date_idx").on(
      table.taskId,
      table.localDate,
    ),
    index("tally_days_grimoire_id_idx").on(table.grimoireId),
  ],
);

export { tallyDays };
