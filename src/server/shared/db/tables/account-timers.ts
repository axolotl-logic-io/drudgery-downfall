import { integer, jsonb, pgTable, uuid } from "drizzle-orm/pg-core";
import type { UserId } from "#src/domain/shared/ids.ts";
import { users } from "./users.ts";

// history has no type, because its shape can be older than the build that reads
// it.
const accountTimers = pgTable("account_timers", {
  userId: uuid("user_id")
    .$type<UserId>()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  revision: integer("revision").notNull(),
  history: jsonb("history").notNull(),
});

export { accountTimers };
