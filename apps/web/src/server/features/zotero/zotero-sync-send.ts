// What a sync of a Zotero List passage sends to Zotero (zotero-sync.ts). It
// sends each pending checkmark change as a change to the item's tags,
// keeping its other tags and fields, and reads the item again when someone
// changed it in Zotero meanwhile. Then it sends each waiting note
// (zotero-sync-send-notes.ts).

import {
  readItem,
  writeTags,
  type ZoteroItem,
  type ZoteroTag,
} from "@/server/features/zotero/api/zotero-library.ts";
import { readDeletedItems } from "@/server/features/zotero/api/zotero-library-notes.ts";
import {
  ZoteroError,
  type ZoteroKey,
} from "@/server/features/zotero/api/zotero-request.ts";
import {
  SEND_ATTEMPTS,
  type Sending,
  type Sent,
  SyncStoppedError,
  type WaitingNote,
} from "@/server/features/zotero/zotero-sending.ts";
import { sendNote } from "@/server/features/zotero/zotero-sync-send-notes.ts";
import type { SyncStart } from "@/server/features/zotero/zotero-sync-state.ts";

// What the sync does with one pending checkmark change.
interface Change {
  readonly itemKey: string;
  readonly checked: boolean;
}

function withCheckmark(
  tags: readonly ZoteroTag[],
  tag: string,
  isChecked: boolean,
): ZoteroTag[] {
  const others = tags.filter((each) => each.tag !== tag);
  if (isChecked) {
    return [...others, { tag }];
  }
  return others;
}

// Sends one change, reading the item again each time someone changed it
// first. Records the item as skipped when it left the collection or the
// library.
async function sendChange(
  sending: Sending,
  change: Change,
  item: ZoteroItem | undefined,
  attempt: number,
): Promise<void> {
  if (item === undefined || !item.collections.includes(sending.collectionKey)) {
    sending.skipped.add(change.itemKey);
    return;
  }
  const hasTag = item.tags.some(({ tag }) => tag === sending.tag);
  if (hasTag === change.checked) {
    sending.confirmed.set(change.itemKey, change.checked);
    return;
  }
  const tags = withCheckmark(item.tags, sending.tag, change.checked);
  const written = await writeTags(sending.key, item, tags);
  if (written === "saved") {
    sending.confirmed.set(change.itemKey, change.checked);
    return;
  }
  if (written === "missing") {
    sending.skipped.add(change.itemKey);
    return;
  }
  if (attempt >= SEND_ATTEMPTS) {
    throw new ZoteroError("unavailable", { operation: "sendChange" });
  }
  await sendChange(
    sending,
    change,
    await readItem(sending.key, change.itemKey),
    attempt + 1,
  );
}

function waitingNotes(start: SyncStart): WaitingNote[] {
  return start.notes.flatMap((note) => {
    const { pending } = note;
    if (pending === undefined) {
      return [];
    }
    return [{ ...note, pending }];
  });
}

// Nothing sent yet, but for the tries of earlier syncs.
function nothingSent(start: SyncStart): Sent {
  return {
    confirmed: new Map(),
    skipped: new Set(),
    notesSent: new Map(),
    gone: new Set(),
    tried: new Map(
      start.notes.flatMap(({ id, tried }): [string, number][] => {
        if (tried === undefined) {
          return [];
        }
        return [[id, tried]];
      }),
    ),
  };
}

// Records each confirmed or skipped change before the next write can fail.
async function sendChanges(
  start: SyncStart,
  key: ZoteroKey & { readonly writeAccess: boolean },
  items: readonly ZoteroItem[],
  sent: Sent,
): Promise<void> {
  const tag = start.checkmarkTag;
  let changes: Change[] = [];
  if (tag !== undefined) {
    changes = start.references.flatMap(({ itemKey, pending }) => {
      if (pending === undefined) {
        return [];
      }
      return [{ itemKey, checked: pending }];
    });
  }
  const waiting = waitingNotes(start);
  if (changes.length === 0 && waiting.length === 0) {
    return;
  }
  if (!key.writeAccess) {
    throw new SyncStoppedError("no-write-access");
  }
  let deleted: ReadonlySet<string> = new Set();
  if (waiting.some((note) => note.tried === note.revision)) {
    deleted = await readDeletedItems(key);
  }
  const byKey = new Map(items.map((item) => [item.key, item]));
  const sending: Sending = {
    ...sent,
    key,
    collectionKey: start.collectionKey,
    tag: tag ?? "",
    items: byKey,
    deleted,
  };
  const marked = changes.reduce(
    (ready, change) =>
      ready.then(() =>
        sendChange(sending, change, byKey.get(change.itemKey), 1),
      ),
    Promise.resolve(),
  );
  await waiting.reduce(
    (ready, note) => ready.then(() => sendNote(sending, note)),
    marked,
  );
}

export { nothingSent, sendChanges };
