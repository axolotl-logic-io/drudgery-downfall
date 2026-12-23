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
import { and, eq, exists, inArray, or, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import {
  type StoredCitation,
  workKey,
} from "@/server/features/essays/citation-reads.ts";
import {
  outlineNode,
  type StoredNode,
} from "@/server/features/essays/essay-nodes.ts";
import {
  type EssayWrite,
  essayScope,
} from "@/server/features/essays/essay-scope.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import {
  essayCitations,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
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

const NODE_ROWS = z.array(
  z.object({
    id: z.string(),
    parentId: z.string().nullable(),
    kind: z.enum(["topic", "paragraph"]),
    name: z.string().nullable(),
    content: z.string().nullable(),
    position: z.number(),
    removal: z.string().nullable(),
    version: z.number(),
    savedBy: z.string().nullable(),
    updatedAt: JSON_INSTANT,
  }),
);

const CITATION_ROWS = z.array(
  z.object({
    id: z.string(),
    nodeId: z.string(),
    referenceId: z.string().nullable(),
    referenceHref: z.string().nullable(),
    workKey: z.string(),
    worksCited: z.unknown(),
    defaultText: z.string(),
    ownText: z.string().nullable(),
  }),
);

const REFERENCE_ROWS = z.array(
  z.object({
    id: z.string(),
    href: z.string().nullable(),
    entry: z.unknown(),
    itemKey: z.string(),
    library: z.string(),
    defaultText: z.string(),
  }),
);

const LOCKED_ESSAY = z.object({
  version: z.number(),
  seenVersion: z.number(),
  nodes: NODE_ROWS,
  citations: CITATION_ROWS,
  references: REFERENCE_ROWS,
  savedBy: z.string().nullable(),
});

const NO_ROWS: SQL = sql`'[]'::json`;

// The locked essay's id. Each part that reads it runs after the essay's lock.
const LOCKED_ID: SQL = sql`any(array(select id from essay))`;

function nodesColumn(): SQL {
  return jsonRows(sql`(
    select ${outlineNodes.id}, ${outlineNodes.parentId} as "parentId",
           ${outlineNodes.kind}, ${outlineNodes.name}, ${outlineNodes.content},
           ${outlineNodes.position}, ${outlineNodes.removal},
           ${outlineNodes.version}, ${outlineNodes.savedBy} as "savedBy",
           ${outlineNodes.updatedAt} as "updatedAt"
    from ${outlineNodes}
    where ${outlineNodes.essayId} = ${LOCKED_ID}
    order by ${outlineNodes.position}
  )`);
}

function citationsColumn({ paragraph, citations, join }: ParagraphReads): SQL {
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
  return jsonRows(sql`(
    select ${essayCitations.id}, ${essayCitations.nodeId} as "nodeId",
           ${essayCitations.referenceId} as "referenceId",
           ${essayCitations.referenceHref} as "referenceHref",
           ${essayCitations.workKey} as "workKey",
           ${essayCitations.worksCited} as "worksCited",
           ${essayCitations.defaultText} as "defaultText",
           ${essayCitations.ownText} as "ownText"
    from ${essayCitations}
    join ${outlineNodes} on ${outlineNodes.id} = ${essayCitations.nodeId}
    where ${outlineNodes.essayId} = ${LOCKED_ID} and ${or(...wanted)}
    order by ${essayCitations.id}
    for share of ${sql.identifier("essay_citations")}
  )`);
}

// The lists of the picked references. A move or a sync holds its list while
// it changes many references, so each list is locked before the references
// and neither waits for the other's.
function citedLists({ references }: ParagraphReads): SQL {
  if (references.length === 0) {
    return sql``;
  }
  return sql`,
    cited_lists as (
      select ${zoteroPassages.listId}, ${zoteroPassages.zoteroUserId}
      from ${zoteroPassages}
      where ${zoteroPassages.questId} = any(array(select quest_id from essay))
        and ${zoteroPassages.listId} in (
          select ${zoteroReferences.listId} from ${zoteroReferences}
          where ${inArray(zoteroReferences.id, [...references])}
        )
      order by ${zoteroPassages.listId}
      for share
    )`;
}

// The lock keeps each picked reference until the save cites it. A reference
// that a sync, or its list's removal, took away during the wait is left out.
function referencesColumn({ references }: ParagraphReads): SQL {
  if (references.length === 0) {
    return NO_ROWS;
  }
  return jsonRows(sql`(
    select ${zoteroReferences.id}, ${zoteroReferences.href},
           ${zoteroReferences.entry}, ${zoteroReferences.itemKey} as "itemKey",
           cited_lists.zotero_user_id as library,
           ${zoteroReferences.defaultCitationText} as "defaultText"
    from ${zoteroReferences}
    join cited_lists on cited_lists.list_id = ${zoteroReferences.listId}
    where ${zoteroReferences.listId} = any(array(select list_id from cited_lists))
      and ${zoteroReferences.questId} = any(array(select quest_id from essay))
      and ${inArray(zoteroReferences.id, [...references])}
      and ${zoteroReferences.defaultCitationText} is not null
    order by ${zoteroReferences.id}
    for share of ${sql.identifier("zotero_references")}
  )`);
}

function authorColumn({ paragraph }: ParagraphReads): SQL {
  if (paragraph === undefined) {
    return sql`null`;
  }
  return sql`(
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

// Locks the acting account, the quest, the essay and the user's membership,
// in that order, and then the citations and references. A Writing event
// references its quest, so the quest is locked before its essay and a
// concurrent quest deletion can cascade without a lock cycle. The membership
// comes after the essay, so a member can be removed while their save waits,
// and the save then finds no one to save for. No row when the essay is gone
// or not open to user.
async function lockOnce(
  { tx, user, address }: EssayWrite,
  reads: ParagraphReads,
): Promise<z.infer<typeof LOCKED_ESSAY> | undefined> {
  const { rows } = await tx.execute(sql`
    with account as (
      select id from ${users} where ${eq(users.id, user)} for key share
    ),
    quest as (
      select ${quests.id}, ${quests.userId} from ${quests}
      where ${and(
        eq(quests.id, address.questId),
        grimoireOpenTo(user),
        exists(sql`(select from account)`),
      )}
      for key share
    ),
    essay as (
      select ${passages.id}, ${passages.questId}, ${passages.version}
      from ${passages}
      where ${and(essayScope(user, address), exists(sql`(select from quest)`))}
      for update
    ),
    member as (
      select ${grimoireMembers.userId} from ${grimoireMembers}
      where ${grimoireMembers.questId} = any(array(select quest_id from essay))
        and ${eq(grimoireMembers.userId, user)}
      for key share
    )${citedLists(reads)}
    select essay.version,
           (select seen.version from ${passages} seen where seen.id = essay.id) as "seenVersion",
           ${nodesColumn()} as nodes,
           ${citationsColumn(reads)} as citations,
           ${referencesColumn(reads)} as "references",
           ${authorColumn(reads)} as "savedBy"
    from essay
    where exists (select from quest where user_id = ${user})
      or exists (select from member)
  `);
  return LOCKED_ESSAY.optional().parse(rows[0]);
}

// Locks the essay and reads what a change to it needs. undefined when the
// essay is gone or not open to user.
async function lockEssay(
  write: EssayWrite,
  reads: ParagraphReads = OUTLINE_ONLY,
): Promise<LockedEssay | undefined> {
  let locked = await lockOnce(write, reads);
  if (locked !== undefined && locked.version !== locked.seenVersion) {
    // Another change to the outline was saved during the wait. The essay is
    // locked now, so a second read finds all of it.
    locked = await lockOnce(write, reads);
    if (locked !== undefined && locked.version !== locked.seenVersion) {
      throw new Error("The essay changed while it was locked");
    }
  }
  if (locked === undefined) {
    return undefined;
  }
  return {
    rows: locked.nodes.map((row) => ({
      ...outlineNode(row),
      position: row.position,
      removal: row.removal,
      version: row.version,
      savedBy: row.savedBy,
      updatedAt: row.updatedAt,
    })),
    citations: new Map(locked.citations.map((each) => [each.id, each])),
    references: new Map(
      locked.references.map((each) => [
        each.id,
        {
          referenceId: each.id,
          referenceHref: each.href,
          workKey: workKey(each.library, each.itemKey),
          worksCited: each.entry,
          defaultText: each.defaultText,
        },
      ]),
    ),
    savedBy: locked.savedBy,
  };
}

export type { CitationSource, LockedEssay, ParagraphReads };
export { lockEssay };
