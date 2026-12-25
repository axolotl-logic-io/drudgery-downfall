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
// drizzle-kit loads this file and can't read @/, so it imports with #src/.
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

// A user's Zotero connection: the API key that Zotero's OAuth flow gave
// Drudgery's Downfall for their personal library, which never leaves the server.
// A row goes when its user disconnects or Drudgery's Downfall learns that the
// key no longer works.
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

// A user's OAuth request while they approve access on Zotero's site: the
// temporary token and its secret, and the page to return to.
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

// The Zotero side of a Zotero List passage (a passages row of that type):
// the collection it imports from its owner's personal library, and how its last
// sync went. custom_name stops the passage from following the collection's
// renames. checkable says whether the references show checkmarks.
// sync_started_at holds the time a running sync began.
// unavailable says why the collection can't be reached, until a sync reaches
// it. last_sync_problem says why the latest sync failed, or is null when it
// didn't. items_version says which items the references hold, so that a sync
// reads them only when they changed, or is null when it must read them
// (src/server/features/zotero/api/zotero-library.ts). reordered says someone in
// the grimoire has moved a reference, so syncs keep the references' order
// rather than setting Works Cited order.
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
    // Named here, because Postgres cuts names after 63 characters and the
    // generated one is longer.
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

// A reference that a Zotero List passage imported: one bibliographic item
// directly in the collection, as its Works Cited entry. position is its place
// in the passage, which people in the grimoire may change. checked is its
// checkmark. buried says someone in the grimoire set the reference aside under
// the passage's Buried section, and the reference keeps its position meanwhile.
// Zotero has neither: syncs keep both.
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
    // A reference is open to the people of its own grimoire, so that must be
    // its passage's grimoire. Named here, because the generated name is longer
    // than Postgres keeps.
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
