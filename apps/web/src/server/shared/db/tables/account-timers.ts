import { integer, jsonb, pgTable, uuid } from "drizzle-orm/pg-core";
import type { UserId } from "../../../../domain/shared/ids.ts";
import { users } from "./users.ts";

// An account's timer. history has no type, because its shape can be older than
// the build that reads it: the read checks it and falls back to an empty timer
// (src/server/features/timer/current-timer-reads.ts).
const accountTimers = pgTable("account_timers", {
  userId: uuid("user_id")
    .$type<UserId>()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  revision: integer("revision").notNull(),
  history: jsonb("history").notNull(),
});

export { accountTimers };
