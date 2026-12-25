// Importing a Zotero collection as a passage, and syncing the passage with it.
// Both only read Zotero, outside any transaction. A sync holds the passage in
// the database meanwhile, then saves what it found
// (src/server/features/zotero/zotero-sync-writes.ts).

import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  ImportProblem,
  SyncProblem,
} from "@/domain/features/zotero/zotero.ts";
import type { Clock } from "@/domain/shared/clock.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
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
import { systemNow } from "@/util/shared/clock.ts";

// Reads the collection through the owner's connection, or says why it
// can't. Ends the connection when Zotero refused its key. A key that this
// deployment can't open leaves the connection for the owner to replace. earlier
// is the version of the items that the passage holds.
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

// Syncs the owner's Zotero List passage with its collection: reads its name and
// items, and saves them. "synced", or the problem that stopped it;
// "already-syncing" when another sync holds the passage or took it over from
// this one, and "missing" when the passage isn't the owner's.
async function syncZoteroPassage(
  owner: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
  now: Clock = systemNow,
): Promise<"synced" | "missing" | "already-syncing" | SyncProblem> {
  const held = await beginZoteroSync(owner, { grimoireId, passageId });
  if (typeof held === "string") {
    if (held === "missing") {
      // The owner's page is out of date, so their reads expire to show what
      // is there now.
      expireReads({ accounts: [owner] });
    }
    return held;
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
      return found;
    }
    return await finishZoteroSync(owner, held, found);
  } catch (error) {
    // Let the passage go, so that the next sync needn't wait to take it over.
    // When that fails too, the first error is still the one to throw.
    await Promise.allSettled([failZoteroSync(owner, held, "site-fault")]);
    throw error;
  }
}

// Imports the collection from the owner's connected Zotero library as a new
// passage at the end of their grimoire, or says which problem stopped the
// import; "missing" when the grimoire isn't the owner's.
async function importZoteroCollection(
  owner: UserId,
  grimoireId: GrimoireId,
  source: { readonly collectionKey: string; readonly checkable: boolean },
  now: Clock = systemNow,
): Promise<
  AddedPassage | { readonly kind: "problem"; readonly problem: ImportProblem }
> {
  const connection = await readImportConnection(owner, grimoireId);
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
  // Zotero always sends the items to a read that names no version.
  const { items = [] } = found;
  return insertZoteroPassage(owner, grimoireId, {
    ...source,
    ...found,
    items,
    zoteroUserId,
  });
}

export { importZoteroCollection, syncZoteroPassage };
