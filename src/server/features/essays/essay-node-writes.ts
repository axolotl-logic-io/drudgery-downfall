// The writes that outline changes and paragraph saves share. Each change
// locks its essay and then reads what it needs (essay-lock-reads.ts), and saves
// everything it does in one statement.
import { and, eq, gte, notInArray, type SQLWrapper, sql } from "drizzle-orm";
import {
  NODE_ID,
  type NodeContent,
  type NodeId,
} from "@/domain/features/essays/outline.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type LockedEssay,
  lockEssay,
  type ParagraphReads,
} from "@/server/features/essays/essay-lock-reads.ts";
import type { StoredNode } from "@/server/features/essays/essay-nodes.ts";
import type { EssayWrite } from "@/server/features/essays/essay-scope.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// What a change saves, all in one statement.
interface EssaySave {
  // Updates of one node each, which must find it as the change read it.
  readonly updates: readonly SQLWrapper[];
  readonly queries: readonly SQLWrapper[];
}

// Saves the change. The queries run in no fixed order, none sees what another
// writes, and no two may write the same row. Postgres checks their references
// at the end, so one can add a row that another's row names.
//
// The locks keep the essay and its nodes as the change read them, so each
// update finds its row. If one doesn't, the save fails instead of replacing
// text that no one has seen.
async function saveEssay(
  tx: Transaction,
  { updates, queries }: EssaySave,
): Promise<void> {
  const names = [...updates, ...queries].map((_, index) =>
    sql.identifier(`write_${index}`),
  );
  const parts = [...updates, ...queries].map(
    (query, index) => sql`${names[index]} as ${query}`,
  );
  const found = names
    .slice(0, updates.length)
    .map((name) => sql`(select count(*) from ${name})`);
  const { rows } = await tx.execute<{ found: number }>(sql`
    with ${sql.join(parts, sql.raw(", "))}
    select (${sql.join([sql`0`, ...found], sql.raw(" + "))})::int as found
  `);
  if (rows[0]?.found !== updates.length) {
    throw new Error("The essay changed while it was locked");
  }
}

// What a change to an essay answers, and what it saves, if anything.
interface EssayOutcome<T> {
  readonly result: T;
  readonly save?: EssaySave;
}

// Works out a change with the essay locked, saves it, and expires what it
// shows. A change that leaves the essay as it is saves nothing, and only the
// user's own page can be out of date.
async function writeOutline<T extends { readonly kind: string }>(
  name: string,
  { user, address, at }: Omit<EssayWrite, "tx">,
  work: (write: EssayWrite, essay: LockedEssay) => EssayOutcome<T>,
  reads?: ParagraphReads,
): Promise<T | { readonly kind: "missing" }> {
  const { result, isChanged } = await writeTransaction(name, async (tx) => {
    const write = { tx, user, address, at };
    const essay = await lockEssay(write, reads);
    if (essay === undefined) {
      return { result: { kind: "missing" } as const, isChanged: false };
    }
    const outcome = work(write, essay);
    const { save } = outcome;
    if (save === undefined || save.updates.length + save.queries.length === 0) {
      return { result: outcome.result, isChanged: false };
    }
    await saveEssay(tx, save);
    return { result: outcome.result, isChanged: true };
  });
  if (result.kind === "saved") {
    expireReads({
      accounts: [user],
      grimoires: isChanged ? [address.grimoireId] : [],
    });
  }
  return result;
}

function newNodeId(): NodeId {
  return NODE_ID.parse(crypto.randomUUID());
}

// The node removed or restored, with new prose when change has content.
function revised<T extends StoredNode>(
  { user, at }: EssayWrite,
  node: T,
  change: { readonly removal: string | null; readonly content?: string },
): T {
  return {
    ...node,
    ...change,
    version: node.version + 1,
    savedBy: user,
    updatedAt: at,
  };
}

interface NodeChanges {
  // Nodes to add under parentId, after one of its children or last.
  readonly added?: {
    readonly parentId: NodeId | null;
    readonly after: NodeId | undefined;
    readonly nodes: readonly (NodeContent & { readonly id: NodeId })[];
  };
  // Nodes that are there already, as revised leaves them.
  readonly changed?: readonly StoredNode[];
}

// What saves the changes, and the outline's rows after them.
function nodeWrites(
  { tx, user, at, address: { essayId } }: EssayWrite,
  rows: readonly StoredNode[],
  { added, changed = [] }: NodeChanges,
): EssaySave & { readonly rows: readonly StoredNode[] } {
  const { parentId = null, after, nodes = [] } = added ?? {};
  const index =
    after === undefined
      ? rows.length
      : rows.findIndex(({ id }) => id === after) + 1;
  const last = rows.findLast((each) => each.parentId === parentId);
  const next = rows.slice(index).find((each) => each.parentId === parentId);
  const position = next?.position ?? (last?.position ?? -1) + 1;
  const updates: SQLWrapper[] = [];
  const queries: SQLWrapper[] = [];
  if (nodes.length > 0 && next !== undefined) {
    queries.push(
      tx
        .update(outlineNodes)
        .set({ position: sql`${outlineNodes.position} + ${nodes.length}` })
        .where(
          and(
            eq(outlineNodes.essayId, essayId),
            sql`${outlineNodes.parentId} is not distinct from ${parentId}`,
            gte(outlineNodes.position, position),
            // Each changed node takes its new position below.
            notInArray(
              outlineNodes.id,
              changed.map(({ id }) => id),
            ),
          ),
        ),
    );
  }
  for (const { id, kind, parentId: parent, ...values } of changed) {
    const { version } = values;
    let { position: place } = values;
    if (parent === parentId && place >= position) {
      place += nodes.length;
    }
    updates.push(
      tx
        .update(outlineNodes)
        .set({ ...values, position: place })
        .where(
          and(eq(outlineNodes.id, id), eq(outlineNodes.version, version - 1)),
        )
        .returning({ id: outlineNodes.id }),
    );
  }
  const inserted = nodes.map((node, offset): StoredNode => {
    const savedBy: UserId | null = node.kind === "paragraph" ? user : null;
    return {
      ...node,
      parentId,
      position: position + offset,
      removal: null,
      version: 0,
      savedBy,
      updatedAt: at,
    };
  });
  if (inserted.length > 0) {
    queries.push(
      tx.insert(outlineNodes).values(
        inserted.map((node): typeof outlineNodes.$inferInsert => {
          const kind: (typeof outlineNodes.$inferInsert)["kind"] =
            node.kind === "paragraph" ? "paragraph" : "topic";
          return { ...node, kind, essayId, createdAt: at };
        }),
      ),
    );
  }
  const changedById = new Map(changed.map((node) => [node.id, node]));
  return {
    updates,
    queries,
    rows: rows
      .map((node) => changedById.get(node.id) ?? node)
      .toSpliced(index, 0, ...inserted),
  };
}

export type { EssayOutcome };
export { newNodeId, nodeWrites, revised, writeOutline };
