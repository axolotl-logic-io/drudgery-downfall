import {
  date,
  index,
  numeric,
  pgTable,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { TaskId } from "../../../../domain/features/passages/task.ts";
import type { GrimoireId } from "../../../../domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";

// A tally's total on one date in its grimoire owner's time zone. A row is kept
// by its tally's task id without a foreign key, so removing the tally and
// undoing the removal brings its days back; reads join the task, so a removed
// tally's days are never shown.
const tallyDays = pgTable(
  "tally_days",
  {
    grimoireId: uuid("quest_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => grimoires.id, { onDelete: "cascade" }),
    taskId: uuid("list_item_id").$type<TaskId>().notNull(),
    localDate: date("local_date", { mode: "string" }).notNull(),
    total: numeric("total", { precision: 18, scale: 6 }).notNull(),
  },
  (table) => [
    uniqueIndex("tally_days_list_item_id_local_date_idx").on(
      table.taskId,
      table.localDate,
    ),
    index("tally_days_quest_id_idx").on(table.grimoireId),
  ],
);

export { tallyDays };
