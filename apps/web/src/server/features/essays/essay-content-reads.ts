// What an essay's pages show, for a grimoire's page to read with the rest of
// itself. essay-view-reads.ts makes each page's view of it.
import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import type { CitationCollection } from "@/domain/features/essays/citation.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  citationCollectionsColumn,
  type StoredCitation,
} from "@/server/features/essays/citation-reads.ts";
import {
  outlineNode,
  SHOWN_NODE_FIELDS,
  type ShownNode,
} from "@/server/features/essays/essay-nodes.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import {
  type Row,
  readObject,
  readRows,
} from "@/server/shared/db/read-rows.ts";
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

// The content as essayContentColumn reads it, for toEssayContent.
type EssayContentRow = Omit<EssayContent, "nodes"> & {
  readonly nodes: readonly Row<typeof SHOWN_NODE_FIELDS>[];
};

const ESSAY_NOTE_FIELDS = {
  id: essayNotes.id,
  text: essayNotes.text,
  createdAt: essayNotes.createdAt,
} as const;

const NODES: SQL<EssayContentRow["nodes"]> = readRows(
  SHOWN_NODE_FIELDS,
  (select) =>
    select
      .from(outlineNodes)
      .where(
        and(
          eq(outlineNodes.essayId, passages.id),
          isNull(outlineNodes.removal),
        ),
      )
      .orderBy(asc(outlineNodes.position), asc(outlineNodes.id)),
);

const CITATIONS: SQL<readonly StoredCitation[]> = readRows(
  getTableColumns(essayCitations),
  (select) =>
    select
      .from(outlineNodes)
      .innerJoin(essayCitations, eq(essayCitations.nodeId, outlineNodes.id))
      .where(
        and(
          eq(outlineNodes.essayId, passages.id),
          isNull(outlineNodes.removal),
        ),
      )
      .orderBy(asc(essayCitations.id)),
);

const NOTES: SQL<readonly EssayNote[]> = readRows(ESSAY_NOTE_FIELDS, (select) =>
  select
    .from(essayNotes)
    .where(eq(essayNotes.essayId, passages.id))
    .orderBy(desc(essayNotes.createdAt), desc(essayNotes.id)),
);

// Ordered by the changes' ids, which are bigint and so stay out of the JSON.
function editedColumn(user: UserId): SQL<readonly NodeId[]> {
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
  return sql<
    readonly NodeId[]
  >`(select coalesce(json_agg(node order by last desc), '[]') from ${latest} saved)`;
}

// The words each day added, by the grimoire's days. The ledger is the source
// of both the word count and its day totals. Fold earlier dates into one total
// because only their contribution to the word count is visible.
function daysColumn(today: SQL<string>): SQL<EssayContent["days"]> {
  const { at, wordsBefore, wordsAfter } = essayWordChanges;
  const changed = dateInTimeZone(sql`${at}`, sql`${users.timeZone}`);
  return readRows(
    {
      date: sql<string>`greatest(${changed}, ${today} - ${TALLY_DAYS}::int)::text`,
      total: sql<number>`sum(${wordsAfter} - ${wordsBefore})::int`,
    },
    (select) =>
      select
        .from(essayWordChanges)
        .where(eq(essayWordChanges.essayId, passages.id))
        .groupBy(sql`1`)
        .orderBy(sql`1`),
  );
}

// The content of a query's `lists` row, an essay, for toEssayContent. The
// query must check that the row is open to user, and join its quest and that
// quest's owner as `users`. The day totals depend on the quest's date, so
// keep the read until the quest's next midnight.
function essayContentColumn(
  user: UserId,
  isCiting: boolean,
): SQL<EssayContentRow> {
  const today = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);
  return readObject({
    wordGoal: passages.essayWordGoal,
    today: sql<string>`${today}::text`,
    nodes: NODES,
    citations: CITATIONS,
    edited: editedColumn(user),
    days: daysColumn(today),
    notes: NOTES,
    collections: isCiting
      ? citationCollectionsColumn(user)
      : sql<readonly CitationCollection[]>`'[]'::json`,
  });
}

function toEssayContent(row: EssayContentRow): EssayContent {
  return { ...row, nodes: row.nodes.map((node) => outlineNode(node)) };
}

export type { ESSAY_NOTE_FIELDS, EssayContent };
export { essayContentColumn, toEssayContent };
