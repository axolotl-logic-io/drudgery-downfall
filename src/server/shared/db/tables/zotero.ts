import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  SYNC_PROBLEMS,
  UNAVAILABLE_REASONS,
} from "#src/constants/features/zotero/zotero.ts";
import type { PassageId } from "#src/domain/features/passages/passage.ts";
import type {
  WorksCitedEntry,
  ZoteroReferenceId,
} from "#src/domain/features/zotero/zotero.ts";
import type { GrimoireId, UserId } from "#src/domain/shared/ids.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import { passages } from "./passages.ts";
import { users } from "./users.ts";

const zoteroConnections = pgTable("zotero_connections", {
  userId: uuid("user_id")
    .$type<UserId>()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  zoteroUserId: text("zotero_user_id").notNull(),
  username: text("username").notNull(),
  apiKey: text("api_key").notNull(),
  connectedAt: timestamp("connected_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

const zoteroAuthorizations = pgTable(
  "zotero_authorizations",
  {
    token: text("token").primaryKey(),
    secret: text("secret").notNull(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    returnTo: text("return_to").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("zotero_authorizations_user_id_idx").on(table.userId)],
);

const zoteroPassages = pgTable(
  "zotero_passages",
  {
    passageId: uuid("passage_id").$type<PassageId>().primaryKey(),
    grimoireId: uuid("grimoire_id").$type<GrimoireId>().notNull(),
    zoteroUserId: text("zotero_user_id").notNull(),
    collectionKey: text("collection_key").notNull(),
    collectionName: text("collection_name").notNull(),
    customName: boolean("custom_name").notNull().default(false),
    checkable: boolean("checkable").notNull().default(false),
    syncedAt: timestamp("synced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    syncStartedAt: timestamp("sync_started_at", { withTimezone: true }),
    unavailable: text("unavailable", { enum: UNAVAILABLE_REASONS }),
    lastSyncProblem: text("last_sync_problem", { enum: SYNC_PROBLEMS }),
    itemsVersion: text("items_version"),
    reordered: boolean("reordered").notNull().default(false),
  },
  (table) => [
    // Postgres cuts names after 63 characters, and the generated one is longer.
    foreignKey({
      name: "zotero_passages_passage_fk",
      columns: [table.grimoireId, table.passageId],
      foreignColumns: [passages.grimoireId, passages.id],
    }).onDelete("cascade"),
    check(
      "zotero_passages_unavailable_valid",
      isOneOf(table.unavailable, UNAVAILABLE_REASONS),
    ),
    check(
      "zotero_passages_last_sync_problem_valid",
      isOneOf(table.lastSyncProblem, SYNC_PROBLEMS),
    ),
  ],
);

const zoteroReferences = pgTable(
  "zotero_references",
  {
    id: uuid("id").$type<ZoteroReferenceId>().primaryKey().defaultRandom(),
    grimoireId: uuid("grimoire_id").$type<GrimoireId>().notNull(),
    passageId: uuid("passage_id")
      .$type<PassageId>()
      .notNull()
      .references(() => zoteroPassages.passageId, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    position: integer("position").notNull(),
    entry: jsonb("entry").$type<WorksCitedEntry>().notNull(),
    defaultCitationText: text("default_citation_text"),
    href: text("href"),
    checked: boolean("checked").notNull().default(false),
    buried: boolean("buried").notNull().default(false),
  },
  (table) => [
    // Postgres cuts names after 63 characters, and the generated one is longer.
    foreignKey({
      name: "zotero_references_passage_fk",
      columns: [table.grimoireId, table.passageId],
      foreignColumns: [passages.grimoireId, passages.id],
    }).onDelete("cascade"),
    uniqueIndex("zotero_references_passage_id_item_key_idx").on(
      table.passageId,
      table.itemKey,
    ),
    index("zotero_references_passage_id_position_idx").on(
      table.passageId,
      table.position,
    ),
  ],
);

export {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
};
