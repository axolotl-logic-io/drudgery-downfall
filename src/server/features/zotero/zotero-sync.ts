// Importing a Zotero collection as a passage, and syncing the passage with it.
// Both only read Zotero, outside any transaction. A sync holds the passage in
// the database meanwhile, then saves what it found
// (src/server/features/zotero/zotero-sync-writes.ts).

import type {
  PassageId,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { SyncProblem } from "@/domain/features/zotero/zotero.ts";
import type { Clock } from "@/domain/shared/clock.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { inWorksCitedOrder } from "@/server/features/zotero/api/works-cited.ts";
import {
  readCollectionItems,
  readCollectionName,
} from "@/server/features/zotero/api/zotero-library.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-request.ts";
import { endZoteroConnection } from "@/server/features/zotero/zotero-connection-writes.ts";
import { insertZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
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
// deployment can't open leaves the connection for the owner to replace.
async function readCollection(
  owner: UserId,
  connection: SealedConnection,
  collectionKey: string,
  now: Clock,
): Promise<FoundCollection | SyncProblem> {
  const key = await openConnection(owner, connection);
  if (key === undefined) {
    return "access-ended";
  }
  try {
    return {
      collectionName: await readCollectionName(key, collectionKey),
      items: inWorksCitedOrder(await readCollectionItems(key, collectionKey)),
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
): Promise<"synced" | "missing" | SyncProblem> {
  const held = await beginZoteroSync(owner, { grimoireId, passageId });
  if (typeof held === "string") {
    if (held === "missing") {
      // The owner's page is out of date, so their reads expire to show what
      // is there now.
      expireReads({ accounts: [owner] });
    }
    return held;
  }
  const { connection, zoteroUserId, collectionKey } = held;
  try {
    let found: FoundCollection | SyncProblem;
    if (connection === undefined) {
      found = "access-ended";
    } else if (connection.zoteroUserId === zoteroUserId) {
      found = await readCollection(owner, connection, collectionKey, now);
    } else {
      found = "other-account";
    }
    if (typeof found === "string") {
      await failZoteroSync(owner, held, found, now());
      return found;
    }
    if ((await finishZoteroSync(owner, held, found)) === "overtaken") {
      return "already-syncing";
    }
    return "synced";
  } catch (error) {
    // Let the passage go, so that the next sync needn't wait to take it over.
    await failZoteroSync(owner, held, "zotero-unavailable", now());
    throw error;
  }
}

// Imports the collection from the owner's connected Zotero library as a new
// passage at the end of their grimoire. The passage's id, or the problem that
// stopped the import; "missing" when the grimoire isn't the owner's.
async function importZoteroCollection(
  owner: UserId,
  grimoireId: GrimoireId,
  source: { readonly collectionKey: string; readonly checkable: boolean },
  now: Clock = systemNow,
): Promise<PassageId | PassageNameConflict | "missing" | SyncProblem> {
  const connection = await readImportConnection(owner, grimoireId);
  if (connection === "missing") {
    return "missing";
  }
  if (connection === undefined) {
    return "access-ended";
  }
  const { zoteroUserId } = connection;
  const found = await readCollection(
    owner,
    connection,
    source.collectionKey,
    now,
  );
  if (typeof found === "string") {
    return found;
  }
  return insertZoteroPassage(owner, grimoireId, {
    ...source,
    ...found,
    zoteroUserId,
  });
}

export { importZoteroCollection, syncZoteroPassage };
