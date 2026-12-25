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
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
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

type CitationSource = Omit<StoredCitation, "id" | "nodeId" | "ownText">;

interface ParagraphReads {
  readonly paragraph: NodeId | undefined;
  readonly citations: readonly string[];
  readonly references: readonly ZoteroReferenceId[];
  readonly join: boolean;
}

interface LockedEssay {
  readonly rows: readonly StoredNode[];
  readonly citations: ReadonlyMap<string, StoredCitation>;
  readonly references: ReadonlyMap<string, CitationSource>;
  readonly savedBy: string | null;
}

const CITATION_SOURCE_FIELDS = {
  referenceId: zoteroReferences.id,
  referenceHref: zoteroReferences.href,
  workKey: workKey(
    sql`cited_passages.zotero_user_id`,
    zoteroReferences.itemKey,
  ),
  worksCited: zoteroReferences.entry,
  defaultText: sql`${zoteroReferences.defaultCitationText}`.mapWith(
    zoteroReferences.defaultCitationText,
  ),
} as const;

const NO_ROWS: SQL<readonly never[]> = sql<readonly never[]>`'[]'::json`;

function nodesColumn({
  essayId,
}: EssayAddress): SQL<readonly Row<typeof STORED_NODE_FIELDS>[]> {
  return readRowsSql(
    STORED_NODE_FIELDS,
    (columns) => sql`
      select ${columns}
      from ${outlineNodes}
      where ${eq(outlineNodes.essayId, essayId)}
      order by ${outlineNodes.position}
    `,
  );
}

function citationsColumn(
  { essayId }: EssayAddress,
  { paragraph, citations, join }: ParagraphReads,
): SQL<readonly StoredCitation[]> {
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
      where ${and(eq(outlineNodes.essayId, essayId), or(...wanted))}
      order by ${essayCitations.id}
      for share of ${sql.identifier("essay_citations")}
    `,
  );
}

function citedPassages(
  { grimoireId }: EssayAddress,
  { references }: ParagraphReads,
): SQL {
  if (references.length === 0) {
    return sql``;
  }
  return sql`
    with cited_passages as (
      select ${zoteroPassages.passageId}, ${zoteroPassages.zoteroUserId}
      from ${zoteroPassages}
      where ${eq(zoteroPassages.grimoireId, grimoireId)}
        and ${zoteroPassages.passageId} in (
          select ${zoteroReferences.passageId} from ${zoteroReferences}
          where ${inArray(zoteroReferences.id, [...references])}
        )
      order by ${zoteroPassages.passageId}
      for share
    )`;
}

function referencesColumn(
  { grimoireId }: EssayAddress,
  { references }: ParagraphReads,
): SQL<readonly Row<typeof CITATION_SOURCE_FIELDS>[]> {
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
        and ${eq(zoteroReferences.grimoireId, grimoireId)}
        and ${inArray(zoteroReferences.id, [...references])}
        and ${zoteroReferences.defaultCitationText} is not null
      order by ${zoteroReferences.id}
      for share of ${sql.identifier("zotero_references")}
    `,
  );
}

function authorColumn(
  { essayId }: EssayAddress,
  { paragraph }: ParagraphReads,
): SQL<string | null> {
  if (paragraph === undefined) {
    return sql<null>`null`;
  }
  return sql<string | null>`(
    select ${users.name}
    from ${outlineNodes} join ${users} on ${users.id} = ${outlineNodes.savedBy}
    where ${and(eq(outlineNodes.id, paragraph), eq(outlineNodes.essayId, essayId))}
  )`;
}

const OUTLINE_ONLY: ParagraphReads = {
  paragraph: undefined,
  citations: [],
  references: [],
  join: false,
};

// Lock the grimoire before its essay, or a concurrent grimoire deletion can
// deadlock.
async function lockRows({
  tx,
  user,
  address,
}: EssayWrite): Promise<"locked" | "missing"> {
  const { rows } = await tx.execute(sql`
    with grimoire as (
      select ${grimoires.id}, ${grimoires.userId} from ${grimoires}
      where ${and(eq(grimoires.id, address.grimoireId), grimoireOpenTo(user))}
      for key share
    ),
    essay as (
      select ${passages.id}, ${passages.grimoireId}
      from ${passages}
      where ${and(essayScope(user, address), exists(sql`(select from grimoire)`))}
      for update
    ),
    member as (
      select ${grimoireMembers.userId} from ${grimoireMembers}
      where ${grimoireMembers.grimoireId} = any(array(select grimoire_id from essay))
        and ${eq(grimoireMembers.userId, user)}
      for key share
    )
    select essay.id
    from essay
    where exists (select from grimoire where user_id = ${user})
      or exists (select from member)
  `);
  return rows.length > 0 ? "locked" : "missing";
}

async function lockEssay(
  write: EssayWrite,
  reads: ParagraphReads = OUTLINE_ONLY,
): Promise<LockedEssay | undefined> {
  if ((await lockRows(write)) === "missing") {
    return undefined;
  }
  const { tx, address } = write;
  const fields = {
    nodes: nodesColumn(address),
    citations: citationsColumn(address, reads),
    references: referencesColumn(address, reads),
    savedBy: authorColumn(address, reads),
  } as const;
  const [row] = await readStatement(
    tx,
    fields,
    (columns) => sql`${citedPassages(address, reads)} select ${columns}`,
  );
  if (row === undefined) {
    return undefined;
  }
  const { nodes, citations, references, savedBy } = row;
  return {
    rows: nodes.map((node) => outlineNode(node)),
    citations: new Map(citations.map((each) => [each.id, each])),
    references: new Map(references.map((each) => [each.referenceId, each])),
    savedBy,
  };
}

export type { CitationSource, LockedEssay, ParagraphReads };
export { lockEssay };
