import { and, eq, exists, getColumns, inArray, or, type SQL, sql } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { StoredCitation } from "@/server/features/essays/citation-reads.ts";
import {
  outlineNode,
  STORED_NODE_FIELDS,
  type StoredNode,
} from "@/server/features/essays/essay-nodes.ts";
import { type EssayWrite, essayScope } from "@/server/features/essays/essay-scope.ts";
import { isInFight } from "@/server/shared/db/account-write-lock.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRowsSql, readStatement } from "@/server/shared/db/read-rows.ts";
import { essayCitations, outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface ParagraphReads {
  readonly paragraph: NodeId | undefined;
  readonly citations: readonly string[];
  readonly join: boolean;
}

interface LockedEssay {
  readonly rows: readonly StoredNode[];
  readonly citations: ReadonlyMap<string, StoredCitation>;
  readonly savedBy: string | null;
  readonly isInFight: boolean;
}

const NO_ROWS: SQL<readonly never[]> = sql<readonly never[]>`'[]'::json`;

function nodesColumn({ essayId }: EssayAddress): SQL<readonly Row<typeof STORED_NODE_FIELDS>[]> {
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
    getColumns(essayCitations),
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
  join: false,
};

async function lockRows({ tx, user, address }: EssayWrite): Promise<"locked" | "missing"> {
  const { rows } = await tx.execute<Record<string, unknown>>(sql`
    with goal as (
      select ${goals.id}, ${goals.userId} from ${goals}
      where ${and(eq(goals.id, address.goalId), goalOpenTo(user))}
      for key share
    ),
    essay as (
      select ${passages.id}, ${passages.goalId}
      from ${passages}
      where ${and(essayScope(user, address), exists(sql`(select from goal)`))}
      for update
    ),
    member as (
      select ${goalMembers.userId} from ${goalMembers}
      where ${goalMembers.goalId} = any(array(select goal_id from essay))
        and ${eq(goalMembers.userId, user)}
      for key share
    )
    select essay.id
    from essay
    where exists (select from goal where user_id = ${user})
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
  const { tx, user, address } = write;
  const fields = {
    nodes: nodesColumn(address),
    citations: citationsColumn(address, reads),
    savedBy: authorColumn(address, reads),
    isInFight: isInFight(user),
  } as const;
  const [row] = await readStatement(tx, fields, (columns) => sql`select ${columns}`);
  if (row === undefined) {
    return undefined;
  }
  const { nodes, citations, ...rest } = row;
  return {
    rows: nodes.map((node) => outlineNode(node)),
    citations: new Map(citations.map((each) => [each.id, each])),
    ...rest,
  };
}

export type { LockedEssay, ParagraphReads };
export { lockEssay };
