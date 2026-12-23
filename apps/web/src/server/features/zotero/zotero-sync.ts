// Importing a Zotero collection as a list, and syncing the list with it.
// A sync holds the list in the database, talks to Zotero outside any
// transaction (zotero-sync-send.ts sends the changes that wait), then saves
// what it found and did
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
  type ZoteroItem,
} from "@/server/features/zotero/api/zotero-library.ts";
import {
  readCollectionNotes,
  type ZoteroNote,
} from "@/server/features/zotero/api/zotero-library-notes.ts";
import {
  ZoteroError,
  type ZoteroKey,
} from "@/server/features/zotero/api/zotero-request.ts";
import { endZoteroConnection } from "@/server/features/zotero/zotero-connection-writes.ts";
import type { ZoteroConnectionKey } from "@/server/features/zotero/zotero-key-reads.ts";
import { insertZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import {
  openConnection,
  readImportConnection,
  type SealedConnection,
} from "@/server/features/zotero/zotero-sealed-keys.ts";
import { SyncStoppedError } from "@/server/features/zotero/zotero-sending.ts";
import { beginZoteroSync } from "@/server/features/zotero/zotero-sync-begin.ts";
import {
  nothingSent,
  sendChanges,
} from "@/server/features/zotero/zotero-sync-send.ts";
import { finishZoteroSync } from "@/server/features/zotero/zotero-sync-writes.ts";
import type { SyncedReference } from "@/server/features/zotero/zotero-synced-values.ts";
import { systemNow } from "@/util/shared/clock.ts";

// The connection with its key, once it is to the Zotero account given, if
// one is: SyncStoppedError when there is none, or it is to another account
// than the list's collection.
function connectionFor(
  owner: UserId,
  connection: SealedConnection | undefined,
  zoteroUserId?: string,
): Promise<ZoteroConnectionKey> {
  if (connection === undefined) {
    throw new SyncStoppedError("access-ended");
  }
  if (zoteroUserId !== undefined && connection.zoteroUserId !== zoteroUserId) {
    throw new SyncStoppedError("other-account");
  }
  return openConnection(owner, connection);
}

// The sync's problem for what Zotero answered; ends the owner's connection
// when Zotero refused its key.
async function problemOf(
  owner: UserId,
  connection: SealedConnection | undefined,
  error: unknown,
): Promise<SyncProblem> {
  if (error instanceof SyncStoppedError) {
    return error.problem;
  }
  if (!(error instanceof ZoteroError)) {
    throw error;
  }
  if (error.kind === "access-ended") {
    if (connection !== undefined) {
      await endZoteroConnection(owner, connection.sealedKey);
    }
    return "access-ended";
  }
  if (error.kind === "missing") {
    return "collection-missing";
  }
  return "zotero-unavailable";
}

// The collection's notes, or undefined when Zotero won't show notes to the
// key, which still reads the library.
async function readNotesIfAllowed(
  key: ZoteroKey,
  collectionKey: string,
): Promise<ZoteroNote[] | undefined> {
  try {
    return await readCollectionNotes(key, collectionKey);
  } catch (error) {
    if (error instanceof ZoteroError && error.kind === "access-ended") {
      return undefined;
    }
    throw error;
  }
}

function syncedReferences(
  items: readonly ZoteroItem[],
  checkmarkTag: string | undefined,
  confirmed: ReadonlyMap<string, boolean> = new Map(),
): SyncedReference[] {
  return inWorksCitedOrder(items).map((item) => {
    let isChecked: boolean | null = null;
    if (checkmarkTag !== undefined) {
      isChecked =
        confirmed.get(item.key) ??
        item.tags.some(({ tag }) => tag === checkmarkTag);
    }
    return {
      key: item.key,
      entry: item.entry,
      defaultCitationText: item.defaultCitationText,
      href: item.href,
      checked: isChecked,
    };
  });
}

async function readCollection(
  key: ZoteroKey,
  collectionKey: string,
): Promise<{
  readonly collectionName: string;
  readonly items: readonly ZoteroItem[];
  readonly notes: readonly ZoteroNote[] | undefined;
}> {
  return {
    collectionName: await readCollectionName(key, collectionKey),
    items: await readCollectionItems(key, collectionKey),
    notes: await readNotesIfAllowed(key, collectionKey),
  };
}

// Syncs the owner's Zotero List passage with its collection: reads its
// name and items, sends each pending checkmark change, and saves the
// result. "synced", or the problem that stopped it; "already-syncing" when
// another sync holds the list or took it over from this one, and "missing"
// when the list isn't the owner's.
async function syncZoteroPassage(
  owner: UserId,
  questId: GrimoireId,
  listId: PassageId,
  now: Clock = systemNow,
): Promise<"synced" | "missing" | SyncProblem> {
  const start = await beginZoteroSync(owner, questId, listId);
  if (start === "missing" || start === "already-syncing") {
    return start;
  }
  const sent = nothingSent(start);
  let hasReached = false;
  try {
    const key = await connectionFor(
      owner,
      start.connection,
      start.zoteroUserId,
    );
    const { collectionName, items, notes } = await readCollection(
      key,
      start.collectionKey,
    );
    hasReached = true;
    await sendChanges(start, key, items, sent);
    const outcome = await finishZoteroSync(owner, start, {
      kind: "synced",
      syncedAt: now(),
      collectionName,
      items: syncedReferences(
        items.filter((item) => !sent.skipped.has(item.key)),
        start.checkmarkTag,
        sent.confirmed,
      ),
      notes,
      ...sent,
    });
    if (outcome === "overtaken") {
      return "already-syncing";
    }
    return "synced";
  } catch (error) {
    let problem: SyncProblem = "zotero-unavailable";
    try {
      problem = await problemOf(owner, start.connection, error);
    } finally {
      await finishZoteroSync(owner, start, {
        kind: "failed",
        clock: now,
        problem,
        reached: hasReached,
        ...sent,
      });
    }
    return problem;
  }
}

// Imports the collection from the owner's connected Zotero library, with
// its items' notes, as a new list at the end of their quest, checkable
// through the tag if one is given. The list's id, or the problem that
// stopped the import; "missing" when the quest isn't the owner's.
async function importZoteroCollection(
  owner: UserId,
  questId: GrimoireId,
  source: {
    readonly collectionKey: string;
    readonly checkmarkTag: string | undefined;
  },
  now: Clock = systemNow,
): Promise<PassageId | PassageNameConflict | "missing" | SyncProblem> {
  const connection = await readImportConnection(owner, questId);
  if (connection === "missing") {
    return "missing";
  }
  try {
    const key = await connectionFor(owner, connection);
    if (source.checkmarkTag !== undefined && !key.writeAccess) {
      return "no-write-access";
    }
    const { collectionName, items, notes } = await readCollection(
      key,
      source.collectionKey,
    );
    return await insertZoteroPassage(
      owner,
      questId,
      {
        zoteroUserId: key.zoteroUserId,
        collectionKey: source.collectionKey,
        collectionName,
        checkmarkTag: source.checkmarkTag,
      },
      {
        items: syncedReferences(items, source.checkmarkTag),
        notes: notes ?? [],
        syncedAt: now(),
      },
    );
  } catch (error) {
    return problemOf(owner, connection, error);
  }
}

export { importZoteroCollection, syncZoteroPassage };
