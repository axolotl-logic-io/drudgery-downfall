import { eq, inArray } from "drizzle-orm";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { OutlineResult } from "@/domain/essays/essay-outline.ts";
import type { OutlineChange } from "@/domain/essays/outline.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  newNodeId,
  nodeWrites,
  revised,
  saveTogether,
  writeOutline,
} from "@/server/db/features/essays/essay-node-writes.ts";
import {
  activeOutline,
  insertion,
  type StoredNode,
} from "@/server/db/features/essays/essay-nodes.ts";
import {
  type EssayWrite,
  essayScope,
} from "@/server/db/features/essays/essay-scope.ts";
import { wordWrites } from "@/server/db/features/essays/essay-word-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { integersById } from "@/server/db/shared/integers-by-id.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { outlineNodes } from "@/server/db/tables/essays.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import {
  moveOutline,
  outlineBranch,
  outlineChildren,
} from "@/shared/rules/essays/outline.ts";
import { wordCount } from "@/shared/text/essays/prose.ts";

type Change<Kind extends OutlineChange["kind"]> = Extract<
  OutlineChange,
  { kind: Kind }
>;

async function moveNode(
  { tx }: EssayWrite,
  rows: readonly StoredNode[],
  { id, to }: Change<"move">,
): Promise<OutlineResult> {
  const moved = moveOutline(rows, id, to);
  if (typeof moved === "string") {
    return { kind: moved };
  }
  const ids = moved
    .filter(({ parentId }) => parentId === to.parentId)
    .map((node) => node.id);
  await tx
    .update(outlineNodes)
    .set({
      parentId: to.parentId,
      position: integersById(
        outlineNodes.id,
        ids.map((each, position) => [each, position]),
      ),
    })
    .where(inArray(outlineNodes.id, ids));
  return { kind: "saved" };
}

// Removing a node hides its branch, and Undo brings the branch back.
async function removeOrRestore(
  write: EssayWrite,
  rows: readonly StoredNode[],
  change: Change<"remove" | "undo">,
): Promise<OutlineResult> {
  let expected: string | null = null;
  let removal: string | null = null;
  if (change.kind === "undo") {
    expected = change.removal;
  } else {
    removal = crypto.randomUUID();
  }
  const children = outlineChildren(
    rows.filter((each) => each.removal === null),
  );
  const node = rows.find(({ id }) => id === change.id);
  if (
    node?.removal !== expected ||
    (node.parentId !== null &&
      !outlineBranch(children, null).some(({ id }) => id === node.parentId))
  ) {
    return { kind: "unavailable" };
  }
  let kind: "remove" | "restore" = "remove";
  if (removal === null) {
    kind = "restore";
  }
  const words = [node, ...outlineBranch(children, node.id)].flatMap((each) => {
    if (each.kind !== "paragraph") {
      return [];
    }
    const count = wordCount(each.content);
    if (kind === "remove") {
      return [{ nodeId: each.id, wordsBefore: count, wordsAfter: 0 }];
    }
    return [{ nodeId: each.id, wordsBefore: 0, wordsAfter: count }];
  });
  const { queries } = nodeWrites(write, rows, {
    changed: [revised(write, node, { removal })],
  });
  await saveTogether(write.tx, [...queries, ...wordWrites(write, kind, words)]);
  if (removal === null) {
    return { kind: "saved" };
  }
  return { kind: "saved", undo: { id: node.id, removal } };
}

async function changeWithin(
  write: EssayWrite,
  rows: readonly StoredNode[],
  change: OutlineChange,
): Promise<OutlineResult> {
  if (change.kind === "move") {
    return moveNode(write, rows, change);
  }
  if (change.kind === "undo" || change.kind === "remove") {
    return removeOrRestore(write, rows, change);
  }
  const visible = activeOutline(rows);
  if (change.kind === "add") {
    const place = insertion(visible, change);
    if (place === undefined) {
      return { kind: "destination" };
    }
    const { queries } = nodeWrites(write, rows, {
      added: {
        parentId: place.parentId,
        after: change.after,
        nodes: [{ ...change.node, id: newNodeId() }],
      },
    });
    await saveTogether(write.tx, queries);
    return { kind: "saved" };
  }
  const node = visible.find(({ id }) => id === change.id);
  if (node?.kind !== "section") {
    return { kind: "unavailable" };
  }
  await write.tx
    .update(outlineNodes)
    .set({ name: change.name, updatedAt: write.at })
    .where(eq(outlineNodes.id, node.id));
  return { kind: "saved" };
}

async function changeOutline(
  user: UserId,
  address: EssayAddress,
  change: OutlineChange,
  at = new Date(),
): Promise<OutlineResult> {
  const result = await writeOutline(
    "changeOutline",
    { user, address, at },
    (write, rows) => changeWithin(write, rows, change),
  );
  if (result.kind !== "saved") {
    // The page the change came from is out of date, so the user's own reads
    // expire to show the outline as it is now.
    expireReads({ accounts: [user] });
  }
  return result;
}

async function removeEssay(
  user: UserId,
  address: EssayAddress,
): Promise<"removed" | "missing"> {
  const removed = await withAppErrors("removeEssay", () =>
    getDb()
      .delete(passages)
      .where(essayScope(user, address))
      .returning({ id: passages.id }),
  );
  if (removed.length === 0) {
    return "missing";
  }
  expireReads({ quests: [address.questId] });
  return "removed";
}

export { changeOutline, removeEssay };
