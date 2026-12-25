import { isNotNull, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
// drizzle-kit loads this file and can't read @/, so it imports with #src/.
import {
  CITATION_TEXT_MAX,
  PARAGRAPH_MAX,
} from "#src/constants/features/essays/essays.ts";
import { NOTE_MAX } from "#src/constants/features/notes/notes.ts";
import { PASSAGE_WORD_MAX } from "#src/constants/features/passages/passages.ts";
import type { NodeId } from "#src/domain/features/essays/outline.ts";
import type { PassageId } from "#src/domain/features/passages/passage.ts";
import type {
  WorksCitedEntry,
  ZoteroReferenceId,
} from "#src/domain/features/zotero/zotero.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import { isOneLine } from "#src/server/shared/db/one-line.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import { passages } from "./passages.ts";
import { users } from "./users.ts";
import { zoteroReferences } from "./zotero.ts";

// What a word change came from.
const WORD_CHANGE_KINDS = ["save", "remove", "restore"] as const;

// The database checks a node's position, its kind, a section's name and a
// paragraph's content, so no write can save a node that the outline can't
// show.
const outlineNodes = pgTable(
  "essay_outline_nodes",
  {
    id: uuid("id").$type<NodeId>().primaryKey().defaultRandom(),
    essayId: uuid("essay_id")
      .$type<PassageId>()
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").$type<NodeId>(),
    position: integer("position").notNull(),
    kind: text("kind", { enum: ["topic", "paragraph"] }).notNull(),
    name: text("name"),
    content: text("content"),
    version: integer("version").notNull().default(0),
    savedBy: uuid("saved_by")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Only the removed node is marked. Its descendants keep their own state.
    removal: uuid("removal"),
  },
  (table) => [
    unique("essay_outline_nodes_essay_id_id_unique").on(
      table.essayId,
      table.id,
    ),
    foreignKey({
      name: "essay_outline_parent_fk",
      columns: [table.essayId, table.parentId],
      foreignColumns: [table.essayId, table.id],
    }).onDelete("cascade"),
    index("essay_outline_nodes_essay_id_parent_id_position_idx").on(
      table.essayId,
      table.parentId,
      table.position,
    ),
    check("essay_outline_position_valid", sql`${table.position} >= 0`),
    check(
      "essay_outline_content_valid",
      sql`(${table.kind} = 'topic' and ${table.name} is not null
        and ${isOneLine(table.name, PASSAGE_WORD_MAX)}
        and ${table.content} is null)
        or (${table.kind} = 'paragraph' and ${table.name} is null
        and ${table.content} is not null and char_length(${table.content}) between 1 and ${PARAGRAPH_MAX})`.inlineParams(),
    ),
  ],
);

// Place citations in content with U+FFFC followed by the citation UUID
// and a closing U+FFFC. The snapshot survives loss of the reference.
// The code's rule for own_text is CITATION_TEXT
// (src/domain/features/essays/citation.ts).
const essayCitations = pgTable(
  "essay_citations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nodeId: uuid("node_id")
      .$type<NodeId>()
      .notNull()
      .references(() => outlineNodes.id, { onDelete: "cascade" }),
    referenceId: uuid("reference_id")
      .$type<ZoteroReferenceId>()
      .references(() => zoteroReferences.id, { onDelete: "set null" }),
    referenceHref: text("reference_href"),
    workKey: text("work_key").notNull(),
    worksCited: jsonb("works_cited").$type<WorksCitedEntry>().notNull(),
    defaultText: text("default_text").notNull(),
    ownText: text("own_text"),
  },
  (table) => [
    index("essay_citations_node_id_idx").on(table.nodeId),
    index("essay_citations_reference_id_idx")
      .on(table.referenceId)
      .where(isNotNull(table.referenceId)),
    check(
      "essay_citations_own_text_valid",
      sql`${table.ownText} is null or (${isOneLine(table.ownText, CITATION_TEXT_MAX)})`,
    ),
  ],
);

// One row per affected paragraph, including cuts and restored paragraphs.
// Only prose saves have kind save; structural changes still count toward totals.
const essayWordChanges = pgTable(
  "essay_word_changes",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    essayId: uuid("essay_id")
      .$type<PassageId>()
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    nodeId: uuid("node_id")
      .$type<NodeId>()
      .references(() => outlineNodes.id, { onDelete: "set null" }),
    userId: uuid("user_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    at: timestamp("at", { withTimezone: true }).notNull(),
    wordsBefore: integer("words_before").notNull(),
    wordsAfter: integer("words_after").notNull(),
    kind: text("kind", { enum: WORD_CHANGE_KINDS }).notNull(),
    endsChange: boolean("ends_change").notNull(),
  },
  (table) => [
    index("essay_word_changes_essay_id_at_idx").on(table.essayId, table.at),
    index("essay_word_changes_user_id_at_idx").on(table.userId, table.at),
    index("essay_word_changes_node_id_idx")
      .on(table.nodeId)
      .where(isNotNull(table.nodeId)),
    check(
      "essay_word_changes_kind_valid",
      isOneOf(table.kind, WORD_CHANGE_KINDS),
    ),
  ],
);

// The essay's notes, which everyone who can edit the essay shares.
const essayNotes = pgTable(
  "essay_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    essayId: uuid("essay_id")
      .$type<PassageId>()
      .notNull()
      .references(() => passages.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("essay_notes_essay_id_created_at_idx").on(
      table.essayId,
      table.createdAt,
    ),
    check(
      "essay_notes_text_valid",
      sql`char_length(${table.text}) between 1 and ${NOTE_MAX}`.inlineParams(),
    ),
  ],
);

export { essayCitations, essayNotes, essayWordChanges, outlineNodes };
