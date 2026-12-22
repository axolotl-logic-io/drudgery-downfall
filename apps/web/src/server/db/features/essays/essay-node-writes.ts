// The writes that outline changes and paragraph saves share. Each change
// locks its essay, reads the outline once it holds the locks, and saves
// everything it does in one statement (saveTogether).
import {
  and,
  eq,
  exists,
  gte,
  notInArray,
  type SQLWrapper,
  sql,
} from "drizzle-orm";
import {
  NODE_ID,
  type NodeContent,
  type NodeId,
} from "@/domain/essays/outline.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  type Row,
  type StoredNode,
  toNode,
} from "@/server/db/features/essays/essay-nodes.ts";
import {
  type EssayWrite,
  essayScope,
} from "@/server/db/features/essays/essay-scope.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { grimoireOpenTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { outlineNodes } from "@/server/db/tables/essays.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";

// Locks the acting account, the quest and the essay, in that order, as the
// first statement of tx. A Writing event references its quest, so the quest
// is locked before its essay and a concurrent quest deletion can cascade
// without a lock cycle. "missing" when one of them is gone or the quest is
// not open to user.
//
// When another write made this one wait, the statement sees everything but
// the locked rows as it was before the wait. Read anything else, membership
// included, in a later statement.
async function lockEssay({
  tx,
  user,
  address,
}: EssayWrite): Promise<"locked" | "missing"> {
  // Postgres runs a part that locks on its own, when another part reads it,
  // so each lock waits for the one before.
  const account = tx
    .$with("account")
    .as(
      tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, user))
        .for("key share"),
    );
  const quest = tx.$with("quest").as(
    tx
      .select({ id: quests.id })
      .from(quests)
      .where(
        and(
          eq(quests.id, address.questId),
          grimoireOpenTo(user),
          exists(tx.select({ id: account.id }).from(account)),
        ),
      )
      .for("key share"),
  );
  const [essay] = await tx
    .with(account, quest)
    .select({ id: passages.id })
    .from(passages)
    .where(
      and(
        essayScope(user, address),
        exists(tx.select({ id: quest.id }).from(quest)),
      ),
    )
    .for("update");
  if (essay === undefined) {
    return "missing";
  }
  return "locked";
}

// The essay's nodes, removed ones included, in their saved order. undefined
// when the essay is gone or not open to the user.
async function readOutline({
  tx,
  user,
  address,
}: EssayWrite): Promise<StoredNode[] | undefined> {
  const rows = await tx
    .select({ node: outlineNodes })
    .from(passages)
    .leftJoin(outlineNodes, eq(outlineNodes.essayId, passages.id))
    .where(essayScope(user, address))
    .orderBy(outlineNodes.position);
  if (rows.length === 0) {
    return undefined;
  }
  return rows.flatMap(({ node }) => {
    if (node === null) {
      return [];
    }
    return [toNode(node)];
  });
}

// Runs work with the essay locked and its outline read, and expires what the
// change shows once it is saved.
async function writeOutline<T extends { readonly kind: string }>(
  name: string,
  { user, address, at }: Omit<EssayWrite, "tx">,
  work: (write: EssayWrite, rows: readonly StoredNode[]) => Promise<T>,
): Promise<T | { readonly kind: "unavailable" }> {
  const result = await writeTransaction(
    name,
    async (tx): Promise<T | { readonly kind: "unavailable" }> => {
      const write = { tx, user, address, at };
      if ((await lockEssay(write)) === "missing") {
        return { kind: "unavailable" };
      }
      const rows = await readOutline(write);
      if (rows === undefined) {
        return { kind: "unavailable" };
      }
      return await work(write, rows);
    },
  );
  if (result.kind === "saved") {
    expireReads({ accounts: [user], quests: [address.questId] });
  }
  return result;
}

// Runs the queries as one statement. None sees what another writes, and no
// two may write the same row. Postgres checks their references at its end,
// so one can add a row that another's row names.
async function saveTogether(
  tx: Transaction,
  queries: readonly SQLWrapper[],
): Promise<void> {
  if (queries.length === 0) {
    return;
  }
  const parts = queries.map((query, index) => {
    const name = sql.identifier(`write_${index}`);
    return sql`${name} as ${query}`;
  });
  const list = sql.join(parts, sql.raw(", "));
  await tx.execute(sql`with ${list} select 1`);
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
  // Nodes that are there already, as they will be.
  readonly changed?: readonly StoredNode[];
}

// The queries that save the changes, for saveTogether, and the outline's
// rows after them.
function nodeWrites(
  { tx, user, at, address: { essayId } }: EssayWrite,
  rows: readonly StoredNode[],
  { added, changed = [] }: NodeChanges,
): {
  readonly queries: readonly SQLWrapper[];
  readonly rows: readonly StoredNode[];
} {
  const { parentId = null, after, nodes = [] } = added ?? {};
  let index = rows.length;
  if (after !== undefined) {
    index = rows.findIndex(({ id }) => id === after) + 1;
  }
  const last = rows.findLast((each) => each.parentId === parentId);
  const next = rows.slice(index).find((each) => each.parentId === parentId);
  const position = next?.position ?? (last?.position ?? -1) + 1;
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
    let { position: place } = values;
    if (parent === parentId && place >= position) {
      place += nodes.length;
    }
    queries.push(
      tx
        .update(outlineNodes)
        .set({ ...values, position: place })
        .where(eq(outlineNodes.id, id)),
    );
  }
  const inserted = nodes.map((node, offset): StoredNode => {
    let savedBy: UserId | null = null;
    if (node.kind === "paragraph") {
      savedBy = user;
    }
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
          let kind: Row["kind"] = "topic";
          if (node.kind === "paragraph") {
            kind = "paragraph";
          }
          return { ...node, kind, essayId, createdAt: at };
        }),
      ),
    );
  }
  const changedById = new Map(changed.map((node) => [node.id, node]));
  return {
    queries,
    rows: rows
      .map((node) => changedById.get(node.id) ?? node)
      .toSpliced(index, 0, ...inserted),
  };
}

export { newNodeId, nodeWrites, revised, saveTogether, writeOutline };
