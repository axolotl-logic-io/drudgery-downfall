import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { GrimoireId, UserId } from "#src/domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";
import { users } from "./users.ts";

const errorGroups = pgTable(
  "error_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fingerprint: text("fingerprint").notNull().unique(),
    source: text("source").notNull(),
    name: text("name").notNull(),
    operation: text("operation"),
    message: text("message").notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("error_groups_first_seen_at_idx").on(table.firstSeenAt),
    index("error_groups_last_seen_at_idx").on(table.lastSeenAt),
  ],
);

// user_id is empty only when nobody was signed in.
const errorEvents = pgTable(
  "error_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => errorGroups.id, { onDelete: "cascade" }),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    userId: uuid("user_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .references(() => grimoires.id, { onDelete: "set null" }),
    pageLoadId: uuid("page_load_id"),
    route: text("route"),
    digest: text("digest"),
    release: text("release"),
    browser: text("browser"),
    device: text("device"),
    count: integer("count").notNull().default(1),
    stack: text("stack"),
    details: jsonb("details"),
    breadcrumbs: jsonb("breadcrumbs"),
  },
  (table) => [
    index("error_events_at_idx").on(table.at),
    index("error_events_user_id_at_idx").on(table.userId, table.at),
    index("error_events_group_id_at_idx").on(table.groupId, table.at),
    index("error_events_grimoire_id_idx").on(table.grimoireId),
  ],
);

export { errorEvents, errorGroups };
