// What the two halves of a sync's sending share: zotero-sync-send.ts, which
// sends checkmark changes, and zotero-sync-send-notes.ts.

import type { SyncProblem } from "@/domain/features/zotero/zotero.ts";
import type {
  SentNote,
  StartNote,
} from "@/server/db/features/zotero/zotero-sync-state.ts";
import type { ZoteroItem } from "@/server/infrastructure/zotero/zotero-library.ts";
import type { ZoteroKey } from "@/server/infrastructure/zotero/zotero-request.ts";

// How many times a sync reads an item again and resends its change when
// someone keeps changing the item in Zotero.
const SEND_ATTEMPTS = 3;

// A problem that stops a sync.
class SyncStoppedError extends Error {
  readonly problem: SyncProblem;

  constructor(problem: SyncProblem, options?: ErrorOptions) {
    super(`Zotero sync stopped: ${problem}`, options);
    this.name = "SyncStoppedError";
    this.problem = problem;
  }
}

// A note as it waits for the sync.
interface WaitingNote extends StartNote {
  readonly pending: string;
}

// What a sync has sent so far, as SyncSent describes it: kept outside the
// Zotero calls so that a failure partway still records it.
interface Sent {
  readonly confirmed: Map<string, boolean>;
  readonly skipped: Set<string>;
  readonly notesSent: Map<string, SentNote>;
  readonly gone: Set<string>;
  readonly tried: Map<string, number>;
}

interface Sending extends Sent {
  readonly key: ZoteroKey;
  readonly collectionKey: string;
  readonly tag: string;
  // The collection's items as the sync read them.
  readonly items: ReadonlyMap<string, ZoteroItem>;
  // What someone deleted from the library for good, when a note needs it.
  readonly deleted: ReadonlySet<string>;
}

export type { Sending, Sent, WaitingNote };
export { SEND_ATTEMPTS, SyncStoppedError };
