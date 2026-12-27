import {
  bigint,
  doublePrecision,
  index,
  pgTable,
  uuid,
} from "drizzle-orm/pg-core";
import type { UserId } from "#src/domain/shared/ids.ts";
import { users } from "./users.ts";

// A comparison adds a row for each item, and an item's newest row has its
// rating. An item's ID has no foreign key, because it can be a task's, a
// passage's or a grimoire's.
const priorityMatches = pgTable(
  "priority_matches",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: uuid("item_id").notNull(),
    opponentId: uuid("opponent_id").notNull(),
    score: doublePrecision("score").notNull(),
    rating: doublePrecision("rating").notNull(),
    deviation: doublePrecision("deviation").notNull(),
    volatility: doublePrecision("volatility").notNull(),
  },
  (table) => [
    index("priority_matches_user_id_item_id_id_idx").on(
      table.userId,
      table.itemId,
      table.id,
    ),
  ],
);

export { priorityMatches };
