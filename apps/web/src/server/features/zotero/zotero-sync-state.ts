// What a sync of a Zotero List passage carries between its start and its finish
// (zotero-sync-writes.ts), while it talks to Zotero
// (src/server/features/zotero/zotero-sync.ts), and the rule that merges what
// someone changed here meanwhile.

import { z } from "zod";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  SyncProblem,
  WorksCitedEntry,
} from "@/domain/features/zotero/zotero.ts";
import type { Clock } from "@/domain/shared/clock.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { ZoteroNote } from "@/server/features/zotero/api/zotero-library-notes.ts";
import type { SealedConnection } from "@/server/features/zotero/zotero-sealed-keys.ts";
import type { SyncedReference } from "@/server/features/zotero/zotero-synced-values.ts";

// A note as a sync starts from it: its Zotero note, if a sync added it, the
// text that waits, and its edit count when the sync began. tried is its edit
// count when an earlier sync asked Zotero to add it and got no answer, if one
// did: Zotero may have the note, with the text it had then.
interface StartNote {
  readonly id: string;
  readonly itemKey: string;
  readonly noteKey: string | undefined;
  readonly version: number | undefined;
  readonly pending: string | undefined;
  readonly revision: number;
  readonly tried: number | undefined;
}

// A note the sync added to Zotero or changed or found there, by its row's id.
interface SentNote {
  readonly noteKey: string;
  readonly version: number;
  readonly text: string;
  readonly plain: boolean;
}

// What a sync starts from: when it took hold of the list, the list's
// collection and checkmark tag, the owner's connection if they have one,
// each reference's pending change and mark count, and each note, when it
// began.
interface SyncStart {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
  readonly heldSince: Date | null;
  readonly zoteroUserId: string;
  readonly collectionKey: string;
  readonly checkmarkTag: string | undefined;
  readonly connection: SealedConnection | undefined;
  readonly references: readonly {
    readonly id: string;
    readonly itemKey: string;
    readonly entry: WorksCitedEntry;
    readonly pending: boolean | undefined;
    readonly markRevision: number;
  }[];
  readonly notes: readonly StartNote[];
}

// What a sync sent, whether it went on to succeed or not. confirmed holds
// each item whose checkmark Zotero now has as pending asked, and skipped
// each item whose pending changes were dropped because the item left the
// collection. The rest is by a note's row id: notesSent holds each note
// Zotero now has as it waited, gone each note that an earlier sync added and
// someone deleted in Zotero since, and tried the edit count of each note
// that Zotero may have added without its answer arriving.
interface SyncSent {
  readonly confirmed: ReadonlyMap<string, boolean>;
  readonly skipped: ReadonlySet<string>;
  readonly notesSent: ReadonlyMap<string, SentNote>;
  readonly gone: ReadonlySet<string>;
  readonly tried: ReadonlyMap<string, number>;
}

// How the Zotero half of a sync went. A successful sync read the items and,
// unless Zotero didn't let it, their notes. A failed one says whether it
// reached the collection first.
type SyncEnd =
  | (SyncSent & {
      readonly kind: "synced";
      readonly syncedAt: Date;
      readonly collectionName: string;
      readonly items: readonly SyncedReference[];
      readonly notes: readonly ZoteroNote[] | undefined;
    })
  | (SyncSent & {
      readonly kind: "failed";
      readonly problem: SyncProblem;
      readonly reached: boolean;
      readonly clock: Clock;
    });

// The notes a failed sync tried to add, which its list's last_sync keeps for
// the next sync beside the result that pages show.
const UNANSWERED = z.object({
  tried: z.record(z.string(), z.number().int()).default({}),
});

// A local edit survives sync if it still differs from Zotero and the sync
// did not handle that revision.
function editAfterSync<T>(
  pending: T | null,
  revision: number,
  startedRevision: number | undefined,
  settled: T | null,
): T | null {
  if (pending === null || revision === startedRevision || pending === settled) {
    return null;
  }
  return pending;
}

export type { SentNote, StartNote, SyncEnd, SyncSent, SyncStart };
export { editAfterSync, UNANSWERED };
