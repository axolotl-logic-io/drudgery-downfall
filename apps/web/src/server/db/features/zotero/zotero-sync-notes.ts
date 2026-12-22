// What finishing a sync does to the notes on a Zotero List passage's
// references: they become the notes Zotero has, and an edit made here while
// the sync ran keeps waiting.

import { and, eq, inArray, sql } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import {
  editAfterSync,
  type StartNote,
  type SyncEnd,
  type SyncStart,
} from "@/server/db/features/zotero/zotero-sync-state.ts";
import {
  type ObservedNote,
  positionNotes,
  readNoteValues,
} from "@/server/db/features/zotero/zotero-synced-values.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { zoteroNoteOwnedBy } from "@/server/db/shared/owner-scope.ts";
import { zoteroNotes } from "@/server/db/tables/zotero.ts";

type NoteRow = typeof zoteroNotes.$inferSelect;
type NoteValues = typeof zoteroNotes.$inferInsert;

// A note Zotero has once the sync is over, with the id of the row the sync
// sent it from, if it did, and its place when the sync read every note.
interface NoteFound extends ObservedNote {
  readonly sentId?: string;
  readonly position?: number;
}

// What a sync changes about a note that the list has already.
const SYNCED_FIELDS: readonly (keyof NoteRow)[] = [
  "itemKey",
  "noteKey",
  "version",
  "position",
  "text",
  "plain",
  "pending",
  "writtenBy",
];

// Sent notes override text read before the writes.
function notesFound(
  started: ReadonlyMap<string, StartNote>,
  end: SyncEnd,
  membership: ReadonlySet<string> | undefined,
): Iterable<NoteFound> {
  const notes = new Map<string, NoteFound>();
  if (end.kind === "synced") {
    const { notes: reads = [] } = end;
    for (const read of reads) {
      notes.set(read.key, readNoteValues(read));
    }
  }
  for (const [sentId, sent] of end.notesSent) {
    const previous = started.get(sentId);
    const itemKey = notes.get(sent.noteKey)?.itemKey ?? previous?.itemKey;
    // Zotero can delete a note between the read and the write that replaces it.
    if (previous?.noteKey !== undefined && previous.noteKey !== sent.noteKey) {
      notes.delete(previous.noteKey);
    }
    if (itemKey !== undefined) {
      notes.set(sent.noteKey, { ...sent, itemKey, sentId });
    }
  }
  if (membership === undefined) {
    return notes.values();
  }
  return positionNotes(notes.values(), membership);
}

// The list's note as Zotero has it, with the edit that still waits.
function mergedNote(
  row: NoteRow,
  start: StartNote | undefined,
  { sentId, position = row.position, ...values }: NoteFound,
): NoteRow {
  let edit = row.pending;
  let known: string | undefined = row.text;
  let sentRevision: number | undefined;
  if (sentId !== undefined) {
    // An edit back to the previous text can clear pending while Sync runs.
    edit = row.pending ?? row.text;
    known = start?.pending;
    sentRevision = start?.revision;
  }
  const pending = editAfterSync(edit, row.revision, sentRevision, values.text);
  let { writtenBy } = row;
  if (pending === null && values.text !== known) {
    // Someone wrote this text in Zotero.
    writtenBy = null;
  }
  return { ...row, ...values, position, pending, writtenBy };
}

// The list's note that the sync didn't find in Zotero, or undefined when it
// goes. Only a complete read, which gives membership, shows that Zotero has
// no such note.
function unfoundNote(
  row: NoteRow,
  start: StartNote | undefined,
  end: SyncEnd,
  membership: ReadonlySet<string> | undefined,
): NoteRow | undefined {
  const hasNewRevision = row.revision !== start?.revision;
  if (end.gone.has(row.id) && !hasNewRevision) {
    return undefined;
  }
  if (membership === undefined) {
    if (!end.skipped.has(row.itemKey) || hasNewRevision) {
      return row;
    }
    if (row.noteKey === null) {
      return undefined;
    }
    return { ...row, pending: null };
  }
  if (!membership.has(row.itemKey)) {
    return undefined;
  }
  if (row.noteKey === null) {
    return row;
  }
  if (hasNewRevision && row.pending !== null) {
    // The next sync adds the edited note again.
    return { ...row, noteKey: null, version: null, text: "" };
  }
  return undefined;
}

// Merges what the sync found and did into the list's notes, and answers how
// many still wait. The caller holds the list and its references.
async function applyNotes(
  tx: Transaction,
  owner: UserId,
  start: SyncStart,
  end: SyncEnd,
): Promise<number> {
  const { questId, listId } = start;
  const rows = await tx
    .select()
    .from(zoteroNotes)
    .where(and(eq(zoteroNotes.listId, listId), zoteroNoteOwnedBy(owner)))
    .for("update");
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const rowByKey = new Map(rows.map((row) => [row.noteKey, row]));
  const started = new Map(start.notes.map((note) => [note.id, note]));
  let membership: ReadonlySet<string> | undefined;
  if (end.kind === "synced" && end.notes !== undefined) {
    membership = new Set(end.items.map(({ key }) => key));
  }

  const merged = new Map<string, NoteRow | undefined>();
  const added: NoteValues[] = [];
  for (const note of notesFound(started, end, membership)) {
    let row = rowByKey.get(note.noteKey);
    if (note.sentId !== undefined) {
      row = rowById.get(note.sentId);
    }
    if (row !== undefined) {
      merged.set(row.id, mergedNote(row, started.get(row.id), note));
    } else if (note.position !== undefined) {
      const { sentId: _sentId, position, ...values } = note;
      added.push({ ...values, position, questId, listId });
    }
  }
  const dropped: string[] = [];
  const changed: NoteRow[] = [];
  let waiting = 0;
  for (const row of rows) {
    let after = merged.get(row.id);
    if (!merged.has(row.id)) {
      after = unfoundNote(row, started.get(row.id), end, membership);
    }
    if (after === undefined) {
      dropped.push(row.id);
      continue;
    }
    waiting += Number(after.pending !== null);
    const now = after;
    if (SYNCED_FIELDS.some((field) => now[field] !== row[field])) {
      changed.push(now);
    }
  }

  // The dropped notes first: a note's Zotero key is unique in its list.
  if (dropped.length > 0) {
    await tx
      .delete(zoteroNotes)
      .where(and(inArray(zoteroNotes.id, dropped), zoteroNoteOwnedBy(owner)));
  }
  const written: NoteValues[] = [...changed, ...added];
  if (written.length > 0) {
    await tx
      .insert(zoteroNotes)
      .values(written)
      .onConflictDoUpdate({
        target: zoteroNotes.id,
        set: {
          itemKey: sql`excluded.item_key`,
          noteKey: sql`excluded.note_key`,
          version: sql`excluded.version`,
          position: sql`excluded.position`,
          text: sql`excluded.text`,
          plain: sql`excluded.plain`,
          pending: sql`excluded.pending`,
          writtenBy: sql`excluded.written_by`,
        },
        setWhere: zoteroNoteOwnedBy(owner),
      });
  }
  return waiting;
}

export { applyNotes };
