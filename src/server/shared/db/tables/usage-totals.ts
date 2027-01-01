import { date, integer, snakeCase, text, unique, uuid } from "drizzle-orm/pg-core";

// Totals stay after the rows they count are deleted, so they hold no account
// IDs.
const usageTotals = snakeCase.table(
  "usage_totals",
  {
    id: uuid().primaryKey().defaultRandom(),
    period: text().notNull(),
    startsOn: date({ mode: "string" }).notNull(),
    kind: text().notNull(),
    name: text().notNull(),
    outcome: text().notNull(),
    count: integer().notNull(),
    accounts: integer().notNull(),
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
