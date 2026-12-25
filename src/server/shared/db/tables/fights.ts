import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { FightId } from "#src/domain/features/fights/fight.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import { users } from "./users.ts";

// The database doesn't check which monster a fight has: reads skip a monster
// they don't know, so one can leave the bestiary without breaking old fights.
const fightRecords = pgTable(
  "fights",
  {
    id: uuid("id").$type<FightId>().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    monster: text("monster").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    fledAt: timestamp("fled_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    // How the fight ended (SAVED_RESULT in src/domain/features/fights/fight.ts),
    // once a write that could change it has saved it
    // (src/server/features/fights/fight-results.ts).
    result: jsonb("result"),
  },
  (table) => [
    index("fights_user_id_started_at_idx").on(table.userId, table.startedAt),
    uniqueIndex("fights_one_open_home_idx")
      .on(table.userId)
      .where(sql`${table.closedAt} is null`),
  ],
);

export { fightRecords };
