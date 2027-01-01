import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ImportProblem, SyncProblem } from "@/domain/features/zotero/zotero.ts";
import type { Clock } from "@/domain/shared/clock.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { inWorksCitedOrder } from "@/server/features/zotero/api/works-cited.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import { readCollectionWithItems } from "@/server/features/zotero/api/zotero-library.ts";
import { endZoteroConnection } from "@/server/features/zotero/zotero-connection-writes.ts";
import {
  type AddedPassage,
  insertZoteroPassage,
} from "@/server/features/zotero/zotero-passage-writes.ts";
import {
  openConnection,
  readImportConnection,
  type SealedConnection,
} from "@/server/features/zotero/zotero-sealed-keys.ts";
import {
  beginZoteroSync,
  type FoundCollection,
  failZoteroSync,
  finishZoteroSync,
} from "@/server/features/zotero/zotero-sync-writes.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import type { WriteResult } from "@/server/shared/db/save-change.ts";
import { systemNow } from "@/shared/clock.ts";

async function readCollection(
  owner: UserId,
  connection: SealedConnection,
  {
    collectionKey,
    itemsVersion: earlier,
  }: { readonly collectionKey: string; readonly itemsVersion: string | null },
  now: Clock,
): Promise<FoundCollection | ImportProblem> {
  const key = await openConnection(owner, connection);
  if (key === undefined) {
    return "access-ended";
  }
  try {
    const { name, items, itemsVersion } = await readCollectionWithItems(
      key,
      collectionKey,
      earlier,
    );
    return {
      collectionName: name,
      items: items === undefined ? undefined : inWorksCitedOrder(items),
      itemsVersion,
      syncedAt: now(),
    };
  } catch (error) {
    if (!(error instanceof ZoteroError)) {
      throw error;
    }
    if (error.kind === "access-ended") {
      await endZoteroConnection(owner, connection.sealedKey);
      return "access-ended";
    }
    if (error.kind === "missing") {
      return "collection-missing";
    }
    if (error.kind === "too-large") {
      return "collection-too-large";
    }
    if (error.kind === "busy") {
      return "zotero-busy";
    }
    return "zotero-unavailable";
  }
}

async function syncZoteroPassage(
  owner: UserId,
  goalId: GoalId,
  passageId: PassageId,
  now: Clock = systemNow,
): Promise<WriteResult<"missing" | "already-syncing" | SyncProblem>> {
  const held = await beginZoteroSync(owner, { goalId, passageId });
  if (typeof held === "string") {
    if (held === "missing") {
      expireReads({ accounts: [owner] });
    }
    return { kind: held };
  }
  const { connection, zoteroUserId } = held;
  try {
    let found: FoundCollection | SyncProblem;
    if (connection === undefined) {
      found = "access-ended";
    } else if (connection.zoteroUserId === zoteroUserId) {
      found = await readCollection(owner, connection, held, now);
    } else {
      found = "other-account";
    }
    if (typeof found === "string") {
      await failZoteroSync(owner, held, found);
      return { kind: found };
    }
    return await finishZoteroSync(owner, held, found);
  } catch (error) {
    await Promise.allSettled([failZoteroSync(owner, held, "site-fault")]);
    throw error;
  }
}

async function importZoteroCollection(
  owner: UserId,
  goalId: GoalId,
  source: {
    readonly collectionKey: string;
    readonly checkable: boolean;
    readonly days?: readonly number[] | undefined;
  },
  now: Clock = systemNow,
): Promise<AddedPassage | { readonly kind: "problem"; readonly problem: ImportProblem }> {
  const connection = await readImportConnection(owner, goalId);
  if (connection === "missing") {
    return { kind: "missing" };
  }
  if (connection === undefined) {
    return { kind: "problem", problem: "access-ended" };
  }
  const { zoteroUserId } = connection;
  const found = await readCollection(
    owner,
    connection,
    { collectionKey: source.collectionKey, itemsVersion: null },
    now,
  );
  if (typeof found === "string") {
    return { kind: "problem", problem: found };
  }
  const { items = [] } = found;
  return insertZoteroPassage(owner, goalId, {
    ...source,
    ...found,
    items,
    zoteroUserId,
  });
}

export { importZoteroCollection, syncZoteroPassage };
