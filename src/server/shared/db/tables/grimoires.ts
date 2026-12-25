import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import {
  GRIMOIRE_NAME_MAX,
  GRIMOIRE_STATUSES,
  MOTIVATION_MAX,
} from "#src/constants/features/grimoires/grimoires.ts";
import type { GrimoireId, UserId } from "#src/domain/shared/ids.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import { users } from "./users.ts";

const grimoires = pgTable(
  "grimoires",
  {
    id: uuid("id").$type<GrimoireId>().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    motivation: text("starting_context"),
    status: text("status", { enum: GRIMOIRE_STATUSES })
      .notNull()
      .default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    nextTaskNumber: integer("next_task_number").notNull().default(1),
  },
  (table) => [
    index("grimoires_user_id_idx").on(table.userId),
    check(
      "grimoires_name_valid",
      sql`${table.name} = btrim(${table.name}) and char_length(${table.name}) between 1 and ${GRIMOIRE_NAME_MAX} and ${table.name} !~ U&'[\\0001-\\001F\\007F-\\009F\\2028\\2029]'`.inlineParams(),
    ),
    check(
      "grimoires_starting_context_valid",
      sql`${table.motivation} is null or char_length(${table.motivation}) <= ${MOTIVATION_MAX}`.inlineParams(),
    ),
    check("grimoires_status_valid", isOneOf(table.status, GRIMOIRE_STATUSES)),
  ],
);

export { grimoires };
