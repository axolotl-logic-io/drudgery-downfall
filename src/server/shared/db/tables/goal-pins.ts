import { index, integer, snakeCase, unique, uuid } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { users } from "./users.ts";

const goalPins = snakeCase.table(
  "goal_pins",
  {
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    row: integer(),
    shownPassageIds: uuid().$type<PassageId>().array(),
  },
  (table) => [
    unique("goal_pins_user_id_goal_id_unique").on(table.userId, table.goalId),
    index("goal_pins_goal_id_idx").on(table.goalId),
  ],
);

export { goalPins };
