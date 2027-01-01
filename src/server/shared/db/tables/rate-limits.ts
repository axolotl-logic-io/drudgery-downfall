import { integer, snakeCase, text, timestamp } from "drizzle-orm/pg-core";

const rateLimits = snakeCase.table("rate_limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  windowStartedAt: timestamp({
    withTimezone: true,
  }).notNull(),
});

export { rateLimits };
