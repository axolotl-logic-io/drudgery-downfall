import { snakeCase, uuid } from "drizzle-orm/pg-core";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";

// Labels grouped the items of a goal, and before that each was a list with an
// address of its own. The site only reads this table to lead those addresses
// to their goals.
const goalLabels = snakeCase.table("goal_labels", {
  id: uuid().primaryKey().defaultRandom(),
  goalId: uuid()
    .$type<GoalId>()
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" }),
});

export { goalLabels };
