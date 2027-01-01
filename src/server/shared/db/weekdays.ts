import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

function areWeekdays(column: PgColumn): SQL {
  return sql`${column} <@ array[1, 2, 3, 4, 5, 6, 7] and cardinality(${column}) <= 7`;
}

/** A list in a statement of our own, which Drizzle would spread as parameters. */
function weekdayList(days: readonly number[]): SQL {
  return sql`${JSON.stringify(days).replace("[", "{").replace("]", "}")}::integer[]`;
}

export { areWeekdays, weekdayList };
