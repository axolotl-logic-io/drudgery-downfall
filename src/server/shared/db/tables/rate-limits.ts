import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStartedAt: timestamp("window_started_at", {
    withTimezone: true,
  }).notNull(),
});

export { rateLimits };
