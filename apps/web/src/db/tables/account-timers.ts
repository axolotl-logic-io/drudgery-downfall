import { integer, jsonb, pgTable, uuid } from "drizzle-orm/pg-core";
import { users } from "./users.ts";

export const accountTimers = pgTable("account_timers", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  revision: integer("revision").notNull(),
  history: jsonb("history").notNull(),
});
