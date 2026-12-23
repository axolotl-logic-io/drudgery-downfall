import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { GRIMOIRE_STATUSES } from "../../../../constants/features/grimoires/grimoires.ts";
import type { GrimoireId, UserId } from "../../../../domain/shared/ids.ts";
import { users } from "./users.ts";

const VALID_STATUSES = sql
  .join(
    GRIMOIRE_STATUSES.map((status) => sql`${status}`),
    sql`, `,
  )
  .inlineParams();

// A quest belongs to its owner and is open to them and its accepted members
// (quest_members, src/server/shared/db/owner-scope.ts).
export const quests = pgTable(
  "quests",
  {
    id: uuid("id").$type<GrimoireId>().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startingContext: text("starting_context"),
    status: text("status", { enum: GRIMOIRE_STATUSES })
      .notNull()
      .default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    nextTaskNumber: integer("next_task_number").notNull().default(1),
    // Life: the one quest every user always has, for everyday tasks. It
    // stays Active.
    life: boolean("life").notNull().default(false),
  },
  (table) => [
    index("quests_user_id_idx").on(table.userId),
    uniqueIndex("quests_life_user_idx")
      .on(table.userId)
      .where(sql`${table.life}`),
    check("quests_status_valid", sql`${table.status} in (${VALID_STATUSES})`),
  ],
);
