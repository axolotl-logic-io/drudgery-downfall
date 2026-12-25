import { eq, inArray } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { OutlineResult } from "@/domain/features/essays/essay-outline.ts";
import type { OutlineChange } from "@/domain/features/essays/outline.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type EssayOutcome,
  newNodeId,
  nodeWrites,
  revised,
  writeOutline,
} from "@/server/features/essays/essay-node-writes.ts";
import {
  activeOutline,
  insertion,
  type StoredNode,
} from "@/server/features/essays/essay-nodes.ts";
import {
  type EssayWrite,
  essayScope,
} from "@/server/features/essays/essay-scope.ts";
import { wordWrites } from "@/server/features/essays/essay-word-writes.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { lockPassage } from "@/server/shared/db/grimoire-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import {
  moveOutline,
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";
import { wordCount } from "@/util/features/essays/prose.ts";
import { systemNow } from "@/util/shared/clock.ts";

type Change<Kind extends OutlineChange["kind"]> = Extract<
  OutlineChange,
  { kind: Kind }
>;

function moveNode(
  { tx }: EssayWrite,
  rows: readonly StoredNode[],
  { id, to }: Change<"move">,
): EssayOutcome<OutlineResult> {
  const moved = moveOutline(rows, id, to);
  if (moved.kind === "unchanged") {
    return { result: { kind: "saved" } };
  }
  if (moved.kind !== "moved") {
    return { result: { kind: moved.kind } };
  }
  const ids = moved.rows
    .filter(({ parentId }) => parentId === to.parentId)
    .map((node) => node.id);
  const placed = tx
    .update(outlineNodes)
    .set({
      parentId: to.parentId,
      position: integersById(
        outlineNodes.id,
        ids.map((each, position) => [each, position]),
      ),
    })
    .where(inArray(outlineNodes.id, ids));
  return {
    result: { kind: "saved" },
    save: { updates: [], queries: [placed] },
  };
}

// Removing a node hides its branch, and Undo brings the branch back.
function removeOrRestore(
  write: EssayWrite,
  rows: readonly StoredNode[],
  change: Change<"remove" | "undo">,
): EssayOutcome<OutlineResult> {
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
    return { result: { kind: "missing" } };
  }
  const kind: "remove" | "restore" = removal === null ? "restore" : "remove";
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
  const { updates, queries } = nodeWrites(write, rows, {
    changed: [revised(write, node, { removal })],
  });
  const save = {
    updates,
    queries: [...queries, ...wordWrites(write, kind, words)],
  };
  if (removal === null) {
    return { result: { kind: "saved" }, save };
  }
  return { result: { kind: "saved", undo: { id: node.id, removal } }, save };
}

function changeWithin(
  write: EssayWrite,
  rows: readonly StoredNode[],
  change: OutlineChange,
): EssayOutcome<OutlineResult> {
  if (change.kind === "move") {
    return moveNode(write, rows, change);
  }
  if (change.kind === "undo" || change.kind === "remove") {
    return removeOrRestore(write, rows, change);
  }
  const visible = activeOutline(rows);
  if (change.kind === "add") {
    const place = insertion(visible, change.place);
    if (place === undefined) {
      return { result: { kind: "destination" } };
    }
    const save = nodeWrites(write, rows, {
      added: {
        parentId: place.parentId,
        after: place.after,
        nodes: [{ ...change.node, id: newNodeId() }],
      },
    });
    return { result: { kind: "saved" }, save };
  }
  const node = visible.find(({ id }) => id === change.id);
  if (node?.kind !== "section") {
    return { result: { kind: "missing" } };
  }
  const renamed = write.tx
    .update(outlineNodes)
    .set({ name: change.name, updatedAt: write.at })
    .where(eq(outlineNodes.id, node.id));
  return {
    result: { kind: "saved" },
    save: { updates: [], queries: [renamed] },
  };
}

async function changeOutline(
  user: UserId,
  address: EssayAddress,
  change: OutlineChange,
): Promise<OutlineResult> {
  const result = await writeOutline(
    "changeOutline",
    { user, address, at: systemNow() },
    (write, { rows }) => changeWithin(write, rows, change),
  );
  if (result.kind !== "saved") {
    // The page the change came from is out of date, so the user's own reads
    // expire to show the outline as it is now.
    expireReads({ accounts: [user] });
  }
  return result;
}

// Removes the essay with its outline, notes and word history. "missing" when
// it is gone, or not open to the user.
async function removeEssay(
  user: UserId,
  address: EssayAddress,
): Promise<"removed" | "missing"> {
  const removed = await writeTransaction("removeEssay", async (tx) => {
    // The locks come in the order that every other write takes them, so a
    // removal waits for a change to the grimoire or the essay to finish, and
    // the two never wait for each other.
    const locked = await lockPassage(tx, user, {
      grimoireId: address.grimoireId,
      passageId: address.essayId,
    });
    if (locked === undefined) {
      return [];
    }
    await saveEndedFights(tx, locked.fighters);
    return await tx
      .delete(passages)
      .where(essayScope(user, address))
      .returning({ id: passages.id });
  });
  if (removed.length === 0) {
    // The page still shows an essay that is gone already, so the user's own
    // reads expire.
    expireReads({ accounts: [user] });
    return "missing";
  }
  expireReads({ grimoires: [address.grimoireId] });
  return "removed";
}

export { changeOutline, removeEssay };
