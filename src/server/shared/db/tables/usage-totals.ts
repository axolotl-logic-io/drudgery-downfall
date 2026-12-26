import {
  date,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// Totals stay after the rows they count are deleted, so they hold no account
// IDs.
const usageTotals = pgTable(
  "usage_totals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    period: text("period").notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    outcome: text("outcome").notNull(),
    count: integer("count").notNull(),
    accounts: integer("accounts").notNull(),
  },
  (table) => [
    unique("usage_totals_period_starts_on_kind_name_outcome_unique").on(
      table.period,
      table.startsOn,
      table.kind,
      table.name,
      table.outcome,
    ),
  ],
);

export { usageTotals };
