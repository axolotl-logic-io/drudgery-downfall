import { index, integer, pgTable, unique, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { users } from "./users.ts";

const goalPins = pgTable(
  "goal_pins",
  {
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    row: integer("row"),
    shownPassageIds: uuid("shown_passage_ids").array().$type<PassageId[]>(),
  },
  (table) => [
    unique("goal_pins_user_id_goal_id_unique").on(table.userId, table.goalId),
    index("goal_pins_goal_id_idx").on(table.goalId),
  ],
);

export { goalPins };
