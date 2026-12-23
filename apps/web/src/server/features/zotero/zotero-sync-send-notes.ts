// How a sync sends each waiting note to Zotero, as a child note of its item.
// A note someone changed in Zotero meanwhile takes the text sent, and a note
// deleted there is added again.
//
// A new note goes under a key made from its row's id, and one added again
// under a key made from that id and its last key. So when Zotero adds a note
// but the answer gets lost, the next sync finds it by that key instead of
// adding it twice.

import {
  noteFromHtml,
  noteHtml,
} from "@/server/features/zotero/api/note-text.ts";
import {
  createNote,
  readNote,
  writeNote,
  type ZoteroNote,
} from "@/server/features/zotero/api/zotero-library-notes.ts";
import { zoteroNoteKey } from "@/server/features/zotero/api/zotero-note-key.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-request.ts";
import {
  SEND_ATTEMPTS,
  type Sending,
  SyncStoppedError,
  type WaitingNote,
} from "@/server/features/zotero/zotero-sending.ts";
import type { SentNote } from "@/server/features/zotero/zotero-sync-state.ts";

// What the note's write answers, unless Zotero refused it for lack of
// permission: then SyncStoppedError, without ending the connection, which
// still reads the library.
async function noteWrite<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof ZoteroError && error.kind === "access-ended") {
      throw new SyncStoppedError("no-write-access", { cause: error });
    }
    throw error;
  }
}

function recordSent(sending: Sending, note: WaitingNote, sent: SentNote): void {
  sending.notesSent.set(note.id, sent);
  sending.tried.delete(note.id);
}

function recordGone(sending: Sending, note: WaitingNote): void {
  sending.gone.add(note.id);
  sending.tried.delete(note.id);
}

// Adds the note to its item under noteKey: "exists" when something has that
// key already.
async function addNote(
  sending: Sending,
  note: WaitingNote,
  noteKey: string,
): Promise<"added" | "exists"> {
  const created = await noteWrite(() =>
    createNote(sending.key, {
      parentItem: note.itemKey,
      html: noteHtml(note.pending),
      noteKey,
    }),
  );
  if (created === "exists") {
    return created;
  }
  recordSent(sending, note, {
    noteKey: created.key,
    version: created.version,
    text: note.pending,
    plain: true,
  });
  return "added";
}

// Adds the note again in place of the one under goneKey, which is deleted or
// in the trash in Zotero. An earlier sync may have done so without getting an
// answer: then that note takes the text that waits.
async function replaceNote(
  sending: Sending,
  note: WaitingNote,
  goneKey: string,
  attempt: number,
): Promise<void> {
  const noteKey = await zoteroNoteKey(`${note.id} ${goneKey}`);
  if ((await addNote(sending, note, noteKey)) === "added") {
    return;
  }
  const found = await readNote(sending.key, noteKey);
  if (found?.parentItem !== note.itemKey) {
    throw new ZoteroError("unavailable", { operation: "replaceNote" });
  }
  if (found.trashed) {
    await replaceNote(sending, note, noteKey, attempt);
  } else {
    await changeNote(sending, note, found, attempt);
  }
}

// Gives the note in Zotero the text that waits, reading it again each time
// someone changed it first, and adds it again when it is deleted or in the
// trash there.
async function changeNote(
  sending: Sending,
  note: WaitingNote,
  current: { readonly key: string; readonly version: number },
  attempt: number,
): Promise<void> {
  const written = await noteWrite(() =>
    writeNote(sending.key, current, noteHtml(note.pending)),
  );
  if (typeof written === "number") {
    recordSent(sending, note, {
      noteKey: current.key,
      version: written,
      text: note.pending,
      plain: true,
    });
    return;
  }
  if (attempt >= SEND_ATTEMPTS) {
    throw new ZoteroError("unavailable", { operation: "changeNote" });
  }
  let now: ZoteroNote | undefined;
  if (written === "changed") {
    now = await readNote(sending.key, current.key);
  }
  if (now === undefined || now.trashed) {
    await replaceNote(sending, note, current.key, attempt + 1);
    return;
  }
  await changeNote(sending, note, now, attempt + 1);
}

// Sends a note that Zotero hasn't confirmed yet. An earlier sync may have
// added it without getting an answer. Then what happened to it in Zotero
// since stands, unless someone edited it here too: their text wins, as it
// does for any other note.
async function sendNewNote(sending: Sending, note: WaitingNote): Promise<void> {
  const noteKey = await zoteroNoteKey(note.id);
  const isUnedited = note.tried === note.revision;
  if (isUnedited && sending.deleted.has(noteKey)) {
    recordGone(sending, note);
    return;
  }
  // The first try counts: Zotero may have the text it sent.
  sending.tried.set(note.id, note.tried ?? note.revision);
  if ((await addNote(sending, note, noteKey)) === "added") {
    return;
  }
  const found = await readNote(sending.key, noteKey);
  if (
    found === undefined ||
    (note.tried === undefined && found.parentItem !== note.itemKey)
  ) {
    // Something else in the library has the key, so it stays as it is. After
    // an earlier try it is this note, which someone may have moved.
    sending.tried.delete(note.id);
    throw new ZoteroError("unavailable", { operation: "sendNewNote" });
  }
  const read = noteFromHtml(found.html);
  if (!isUnedited && read.text !== note.pending) {
    if (found.trashed) {
      await replaceNote(sending, note, noteKey, 1);
    } else {
      await changeNote(sending, note, found, 1);
    }
  } else if (found.trashed) {
    recordGone(sending, note);
  } else {
    recordSent(sending, note, { noteKey, version: found.version, ...read });
  }
}

// Sends one waiting note. Records the note's item as skipped when the item
// left the collection.
async function sendNote(sending: Sending, note: WaitingNote): Promise<void> {
  const { itemKey, noteKey, version } = note;
  if (!sending.items.has(itemKey) || sending.skipped.has(itemKey)) {
    sending.skipped.add(itemKey);
  } else if (noteKey === undefined || version === undefined) {
    await sendNewNote(sending, note);
  } else {
    await changeNote(sending, note, { key: noteKey, version }, 1);
  }
}

export { sendNote };
