import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  snakeCase,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { WorksCitedEntry, ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { SYNC_PROBLEMS, UNAVAILABLE_REASONS } from "@/shared/constants/zotero.ts";
import { passages } from "./passages.ts";
import { users } from "./users.ts";

const zoteroConnections = snakeCase.table("zotero_connections", {
  userId: uuid()
    .$type<UserId>()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  zoteroUserId: text().notNull(),
  username: text().notNull(),
  apiKey: text().notNull(),
  connectedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

const zoteroAuthorizations = snakeCase.table(
  "zotero_authorizations",
  {
    token: text().primaryKey(),
    secret: text().notNull(),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    returnTo: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("zotero_authorizations_user_id_idx").on(table.userId)],
);

const zoteroPassages = snakeCase.table(
  "zotero_passages",
  {
    passageId: uuid().$type<PassageId>().primaryKey(),
    goalId: uuid().$type<GoalId>().notNull(),
    zoteroUserId: text().notNull(),
    collectionKey: text().notNull(),
    collectionName: text().notNull(),
    customName: boolean().notNull().default(false),
    checkable: boolean().notNull().default(false),
    syncedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    syncStartedAt: timestamp({ withTimezone: true }),
    unavailable: text({ enum: UNAVAILABLE_REASONS }),
    lastSyncProblem: text({ enum: SYNC_PROBLEMS }),
    itemsVersion: text(),
    reordered: boolean().notNull().default(false),
  },
  (table) => [
    // Postgres cuts names after 63 characters, and the generated one is longer.
    foreignKey({
      name: "zotero_passages_passage_fk",
      columns: [table.goalId, table.passageId],
      foreignColumns: [passages.goalId, passages.id],
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
    check("zotero_passages_unavailable_valid", isOneOf(table.unavailable, UNAVAILABLE_REASONS)),
    check("zotero_passages_last_sync_problem_valid", isOneOf(table.lastSyncProblem, SYNC_PROBLEMS)),
  ],
);

const zoteroReferences = snakeCase.table(
  "zotero_references",
  {
    id: uuid().$type<ZoteroReferenceId>().primaryKey().defaultRandom(),
    goalId: uuid().$type<GoalId>().notNull(),
    passageId: uuid()
      .$type<PassageId>()
      .notNull()
      .references(() => zoteroPassages.passageId, { onDelete: "cascade" }),
    itemKey: text().notNull(),
    position: integer().notNull(),
    entry: jsonb().$type<WorksCitedEntry>().notNull(),
    defaultCitationText: text(),
    href: text(),
    checked: boolean().notNull().default(false),
    // Empty for a reference that was marked before 0163.
    checkedAt: timestamp({ withTimezone: true }),
    buried: boolean().notNull().default(false),
  },
  (table) => [
    // Postgres cuts names after 63 characters, and the generated one is longer.
    foreignKey({
      name: "zotero_references_passage_fk",
      columns: [table.goalId, table.passageId],
      foreignColumns: [passages.goalId, passages.id],
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
    uniqueIndex("zotero_references_passage_id_item_key_idx").on(table.passageId, table.itemKey),
    index("zotero_references_passage_id_position_idx").on(table.passageId, table.position),
  ],
);

export { zoteroAuthorizations, zoteroConnections, zoteroPassages, zoteroReferences };
