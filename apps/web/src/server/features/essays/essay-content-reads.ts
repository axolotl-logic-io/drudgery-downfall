// What an essay's pages show, for a grimoire's page to read with the rest of
// itself. essay-view-reads.ts makes each page's view of it.
import {
  and,
  asc,
  desc,
  eq,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import type { CitationCollection } from "@/domain/features/essays/citation.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import { NODE_ID, type NodeId } from "@/domain/features/essays/outline.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  citationCollectionsColumn,
  STORED_CITATION,
  type StoredCitation,
  toCitationCollections,
} from "@/server/features/essays/citation-reads.ts";
import {
  outlineNode,
  type ShownNode,
} from "@/server/features/essays/essay-nodes.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { jsonObject, namedColumns } from "@/server/shared/db/json-columns.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  essayCitations,
  essayNotes,
  essayWordChanges,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface EssayContent {
  readonly wordGoal: number | null;
  readonly today: string;
  // The nodes that are not removed, in order. A removed section's own nodes
  // are among them.
  readonly nodes: readonly ShownNode[];
  readonly citations: readonly StoredCitation[];
  // The paragraphs whose text the user saved, the latest save first.
  readonly edited: readonly NodeId[];
  readonly days: readonly { readonly date: string; readonly total: number }[];
  readonly notes: readonly EssayNote[];
  // What a paragraph can cite, when the page asked for it.
  readonly collections: readonly CitationCollection[];
}

const ESSAY_CONTENT: z.ZodType<EssayContent> = z.object({
  wordGoal: z.number().nullable(),
  today: z.string(),
  nodes: z.array(
    z
      .object({
        id: z.string(),
        parentId: z.string().nullable(),
        kind: z.enum(outlineNodes.kind.enumValues),
        name: z.string().nullable(),
        content: z.string().nullable(),
        version: z.number(),
      })
      .transform((row) => ({ ...outlineNode(row), version: row.version })),
  ),
  citations: z.array(STORED_CITATION),
  edited: z.array(NODE_ID),
  days: z.array(z.object({ date: z.string(), total: z.number() })),
  notes: z.array(
    z.object({ id: z.string(), text: z.string(), createdAt: JSON_INSTANT }),
  ),
  collections: z.unknown().transform(toCitationCollections),
});

const NODE_ROWS: SQL<unknown> = jsonRows(
  new QueryBuilder()
    .select(
      namedColumns({
        id: outlineNodes.id,
        parentId: outlineNodes.parentId,
        kind: outlineNodes.kind,
        name: outlineNodes.name,
        content: outlineNodes.content,
        version: outlineNodes.version,
      }),
    )
    .from(outlineNodes)
    .where(
      and(eq(outlineNodes.essayId, passages.id), isNull(outlineNodes.removal)),
    )
    .orderBy(asc(outlineNodes.position), asc(outlineNodes.id)),
);

const CITATION_ROWS: SQL<unknown> = jsonRows(
  new QueryBuilder()
    .select(
      namedColumns({
        id: essayCitations.id,
        nodeId: essayCitations.nodeId,
        referenceId: essayCitations.referenceId,
        referenceHref: essayCitations.referenceHref,
        workKey: essayCitations.workKey,
        worksCited: essayCitations.worksCited,
        defaultText: essayCitations.defaultText,
        ownText: essayCitations.ownText,
      }),
    )
    .from(outlineNodes)
    .innerJoin(essayCitations, eq(essayCitations.nodeId, outlineNodes.id))
    .where(
      and(eq(outlineNodes.essayId, passages.id), isNull(outlineNodes.removal)),
    )
    .orderBy(asc(essayCitations.id)),
);

const NOTE_ROWS: SQL<unknown> = jsonRows(
  new QueryBuilder()
    .select(
      namedColumns({
        id: essayNotes.id,
        text: essayNotes.text,
        createdAt: essayNotes.createdAt,
      }),
    )
    .from(essayNotes)
    .where(eq(essayNotes.essayId, passages.id))
    .orderBy(desc(essayNotes.createdAt), desc(essayNotes.id)),
);

// Ordered by the changes' ids, which are bigint and so stay out of the JSON.
function editedColumn(user: UserId): SQL<unknown> {
  const { nodeId, id } = essayWordChanges;
  const latest = new QueryBuilder()
    .select({
      node: sql`${nodeId}`.as("node"),
      last: sql`max(${id})`.as("last"),
    })
    .from(essayWordChanges)
    .where(
      and(
        eq(essayWordChanges.essayId, passages.id),
        eq(essayWordChanges.userId, user),
        eq(essayWordChanges.kind, "save"),
        isNotNull(nodeId),
      ),
    )
    .groupBy(nodeId);
  return sql<unknown>`(select coalesce(json_agg(node order by last desc), '[]') from ${latest} saved)`;
}

// The words each day added, by the grimoire's days. The ledger is the source
// of both the word count and its day totals. Fold earlier dates into one total
// because only their contribution to the word count is visible.
function daysColumn(today: SQL<string>): SQL<unknown> {
  const { at, wordsBefore, wordsAfter } = essayWordChanges;
  const changed = dateInTimeZone(sql`${at}`, sql`${users.timeZone}`);
  return jsonRows(
    new QueryBuilder()
      .select({
        date: sql`greatest(${changed}, ${today} - ${TALLY_DAYS}::int)::text`.as(
          "date",
        ),
        total: sql`sum(${wordsAfter} - ${wordsBefore})::int`.as("total"),
      })
      .from(essayWordChanges)
      .where(eq(essayWordChanges.essayId, passages.id))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
  );
}

// The content of a query's `lists` row, an essay, as one JSON column. The
// query must check that the row is open to user, and join its quest and that
// quest's owner as `users`. toEssayContent parses the column. The day totals
// depend on the quest's date, so keep the read until the quest's next
// midnight.
function essayContentColumn(user: UserId, isCiting: boolean): SQL<unknown> {
  const today = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);
  let collections = sql<unknown>`'[]'::json`;
  if (isCiting) {
    collections = citationCollectionsColumn(user);
  }
  return jsonObject({
    wordGoal: passages.essayWordGoal,
    today: sql`${today}::text`,
    nodes: NODE_ROWS,
    citations: CITATION_ROWS,
    edited: editedColumn(user),
    days: daysColumn(today),
    notes: NOTE_ROWS,
    collections,
  });
}

function toEssayContent(column: unknown): EssayContent {
  return ESSAY_CONTENT.parse(column);
}

export type { EssayContent };
export { essayContentColumn, toEssayContent };
