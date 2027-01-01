import { integer, jsonb, snakeCase, uuid } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { users } from "./users.ts";

// history has no type, because its shape can be older than the build that reads
// it.
const accountTimers = snakeCase.table("account_timers", {
  userId: uuid()
    .$type<UserId>()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  revision: integer().notNull(),
  history: jsonb().notNull(),
});

export { accountTimers };
