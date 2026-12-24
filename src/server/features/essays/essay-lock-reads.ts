// The first statement of every change to an essay's outline or paragraphs.
// It locks what the change depends on and reads the rest, so the change can
// be worked out in memory and saved in one more statement
// (essay-node-writes.ts).
//
// When another write makes this statement wait, only the locked rows are
// sure to be current. It sees the rest, the outline included, as it was
// before the wait. Every change to an outline raises its essay's version, so
// when the locked version is the one from before the wait, the outline is
// current too. Zotero syncs change references and citations without raising
// it, so those rows are locked as well, with a share lock: a key share can
// answer a changed row as it was before the wait.
import {
  and,
  eq,
  exists,
  getTableColumns,
  inArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import {
  type StoredCitation,
  workKey,
} from "@/server/features/essays/citation-reads.ts";
import {
  outlineNode,
  STORED_NODE_FIELDS,
  type StoredNode,
} from "@/server/features/essays/essay-nodes.ts";
import {
  type EssayWrite,
  essayScope,
} from "@/server/features/essays/essay-scope.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import {
  type Row,
  readRowsSql,
  readStatement,
} from "@/server/shared/db/read-rows.ts";
import {
  essayCitations,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

// What a citation copies from the reference it cites.
type CitationSource = Omit<StoredCitation, "id" | "nodeId" | "ownText">;

// What a paragraph save reads beside the outline.
interface ParagraphReads {
  // The paragraph it changes, unless it adds one.
  readonly paragraph: NodeId | undefined;
  readonly citations: readonly string[];
  readonly references: readonly ZoteroReferenceId[];
  // Reads all the essay's citations. A join also keeps those of the paragraph
  // before, which only the outline tells.
  readonly join: boolean;
}

interface LockedEssay {
  // The essay's nodes, removed ones included, in their saved order.
  readonly rows: readonly StoredNode[];
  // The citations asked for, and those of the paragraph, by id.
  readonly citations: ReadonlyMap<string, StoredCitation>;
  // The references that can be cited, by id.
  readonly references: ReadonlyMap<string, CitationSource>;
  // The name of the person who last saved the paragraph.
  readonly savedBy: string | null;
}

// What a citation copies from a reference in the statement's cited_passages.
const CITATION_SOURCE_FIELDS = {
  referenceId: zoteroReferences.id,
  referenceHref: zoteroReferences.href,
  workKey: workKey(
    sql`cited_passages.zotero_user_id`,
    zoteroReferences.itemKey,
  ),
  worksCited: zoteroReferences.entry,
  // The query leaves out references that have none.
  defaultText: sql`${zoteroReferences.defaultCitationText}`.mapWith(
    zoteroReferences.defaultCitationText,
  ),
} as const;

const NO_ROWS: SQL<readonly never[]> = sql<readonly never[]>`'[]'::json`;

// The locked essay's id. Each part that reads it runs after the essay's lock.
const LOCKED_ID: SQL = sql`any(array(select id from essay))`;

const NODES: SQL<readonly Row<typeof STORED_NODE_FIELDS>[]> = readRowsSql(
  STORED_NODE_FIELDS,
  (columns) => sql`
    select ${columns}
    from ${outlineNodes}
    where ${outlineNodes.essayId} = ${LOCKED_ID}
    order by ${outlineNodes.position}
  `,
);

function citationsColumn({
  paragraph,
  citations,
  join,
}: ParagraphReads): SQL<readonly StoredCitation[]> {
  const wanted: SQL[] = [];
  if (join) {
    wanted.push(sql`true`);
  } else {
    if (citations.length > 0) {
      wanted.push(inArray(essayCitations.id, [...citations]));
    }
    if (paragraph !== undefined) {
      wanted.push(eq(essayCitations.nodeId, paragraph));
    }
  }
  if (wanted.length === 0) {
    return NO_ROWS;
  }
  return readRowsSql(
    getTableColumns(essayCitations),
    (columns) => sql`
      select ${columns}
      from ${essayCitations}
      join ${outlineNodes} on ${outlineNodes.id} = ${essayCitations.nodeId}
      where ${outlineNodes.essayId} = ${LOCKED_ID} and ${or(...wanted)}
      order by ${essayCitations.id}
      for share of ${sql.identifier("essay_citations")}
    `,
  );
}

// The passages of the picked references. A move or a sync holds its passage
// while it changes many references, so each passage is locked before the
// references and neither waits for the other's.
function citedPassages({ references }: ParagraphReads): SQL {
  if (references.length === 0) {
    return sql``;
  }
  return sql`,
    cited_passages as (
      select ${zoteroPassages.passageId}, ${zoteroPassages.zoteroUserId}
      from ${zoteroPassages}
      where ${zoteroPassages.grimoireId} = any(array(select grimoire_id from essay))
        and ${zoteroPassages.passageId} in (
          select ${zoteroReferences.passageId} from ${zoteroReferences}
          where ${inArray(zoteroReferences.id, [...references])}
        )
      order by ${zoteroPassages.passageId}
      for share
    )`;
}

// The lock keeps each picked reference until the save cites it. A reference
// that a sync, or its passage's removal, took away during the wait is left out.
function referencesColumn({
  references,
}: ParagraphReads): SQL<readonly Row<typeof CITATION_SOURCE_FIELDS>[]> {
  if (references.length === 0) {
    return NO_ROWS;
  }
  return readRowsSql(
    CITATION_SOURCE_FIELDS,
    (columns) => sql`
      select ${columns}
      from ${zoteroReferences}
      join cited_passages on cited_passages.passage_id = ${zoteroReferences.passageId}
      where ${zoteroReferences.passageId} = any(array(select passage_id from cited_passages))
        and ${zoteroReferences.grimoireId} = any(array(select grimoire_id from essay))
        and ${inArray(zoteroReferences.id, [...references])}
        and ${zoteroReferences.defaultCitationText} is not null
      order by ${zoteroReferences.id}
      for share of ${sql.identifier("zotero_references")}
    `,
  );
}

function authorColumn({ paragraph }: ParagraphReads): SQL<string | null> {
  if (paragraph === undefined) {
    return sql<null>`null`;
  }
  return sql<string | null>`(
    select ${users.name}
    from ${outlineNodes} join ${users} on ${users.id} = ${outlineNodes.savedBy}
    where ${outlineNodes.id} = ${paragraph}
      and ${outlineNodes.essayId} = ${LOCKED_ID}
  )`;
}

const OUTLINE_ONLY: ParagraphReads = {
  paragraph: undefined,
  citations: [],
  references: [],
  join: false,
};

// Locks the acting account, the grimoire, the essay and the user's membership,
// in that order, and then the citations and references. A Writing event
// references its grimoire, so the grimoire is locked before its essay and a
// concurrent grimoire deletion can cascade without a lock cycle. The membership
// comes after the essay, so a member can be removed while their save waits, and
// the save then finds no one to save for. undefined when the essay is gone or
// not open to user.
async function lockOnce(
  { tx, user, address }: EssayWrite,
  reads: ParagraphReads,
): Promise<
  { readonly essay: LockedEssay; readonly isCurrent: boolean } | undefined
> {
  const fields = {
    version: sql<number>`essay.version`,
    // The version from before any wait.
    seenVersion: sql<number>`(select seen.version from ${passages} seen where seen.id = essay.id)`,
    nodes: NODES,
    citations: citationsColumn(reads),
    references: referencesColumn(reads),
    savedBy: authorColumn(reads),
  } as const;
  const [row] = await readStatement(
    tx,
    fields,
    (columns) => sql`
    with account as (
      select id from ${users} where ${eq(users.id, user)} for key share
    ),
    grimoire as (
      select ${grimoires.id}, ${grimoires.userId} from ${grimoires}
      where ${and(
        eq(grimoires.id, address.grimoireId),
        grimoireOpenTo(user),
        exists(sql`(select from account)`),
      )}
      for key share
    ),
    essay as (
      select ${passages.id}, ${passages.grimoireId}, ${passages.version}
      from ${passages}
      where ${and(essayScope(user, address), exists(sql`(select from grimoire)`))}
      for update
    ),
    member as (
      select ${grimoireMembers.userId} from ${grimoireMembers}
      where ${grimoireMembers.grimoireId} = any(array(select grimoire_id from essay))
        and ${eq(grimoireMembers.userId, user)}
      for key share
    )${citedPassages(reads)}
    select ${columns}
    from essay
    where exists (select from grimoire where user_id = ${user})
      or exists (select from member)
  `,
  );
  if (row === undefined) {
    return undefined;
  }
  const { nodes, citations, references, savedBy } = row;
  return {
    isCurrent: row.version === row.seenVersion,
    essay: {
      rows: nodes.map((node) => outlineNode(node)),
      citations: new Map(citations.map((each) => [each.id, each])),
      references: new Map(references.map((each) => [each.referenceId, each])),
      savedBy,
    },
  };
}

// Locks the essay and reads what a change to it needs. undefined when the
// essay is gone or not open to user.
async function lockEssay(
  write: EssayWrite,
  reads: ParagraphReads = OUTLINE_ONLY,
): Promise<LockedEssay | undefined> {
  let locked = await lockOnce(write, reads);
  if (locked?.isCurrent === false) {
    // Another change to the outline was saved during the wait. The essay is
    // locked now, so a second read finds all of it.
    locked = await lockOnce(write, reads);
    if (locked?.isCurrent === false) {
      throw new Error("The essay changed while it was locked");
    }
  }
  return locked?.essay;
}

export type { CitationSource, LockedEssay, ParagraphReads };
export { lockEssay };
