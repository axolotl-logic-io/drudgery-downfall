import { check, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { LabelId } from "@/domain/features/passages/label.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { nameKey } from "@/server/shared/db/name-key.ts";
import { isOneLine } from "@/server/shared/db/one-line.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goals } from "./goals.ts";

// A label groups habits, tasks and tallies in a goal. A label that was a
// passage before 0164 keeps that passage's ID.
const goalLabels = pgTable(
  "goal_labels",
  {
    id: uuid("id").$type<LabelId>().primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull(),
  },
  (table) => [
    uniqueIndex("goal_labels_goal_id_name_idx").on(table.goalId, nameKey(table.name)),
    check("goal_labels_name_valid", isOneLine(table.name, PASSAGE_WORD_MAX)),
  ],
);

export { goalLabels };
