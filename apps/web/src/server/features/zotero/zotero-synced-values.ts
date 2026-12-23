// The rows that what a sync or an import read in Zotero makes: references
// in their order, and notes in their order under each reference.

import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { noteFromHtml } from "@/server/features/zotero/api/note-text.ts";
import type { ZoteroNote } from "@/server/features/zotero/api/zotero-library-notes.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

// A bibliographic item as its reference keeps it.
interface SyncedReference {
  readonly defaultCitationText: string | null;
  readonly key: string;
  readonly entry: WorksCitedEntry;
  readonly href: string | undefined;
  readonly checked: boolean | null;
}

// What a sync or an import saves of a reference. pending is the mark that
// still waits.
interface SyncedReferenceValues extends Omit<SyncedReference, "key"> {
  readonly itemKey: string;
  readonly position: number;
  readonly searchText: string;
  readonly pending?: boolean | null;
}

function referenceValues(
  items: readonly SyncedReference[],
): SyncedReferenceValues[] {
  return items.map(({ key, ...item }, position) => ({
    ...item,
    itemKey: key,
    position,
    searchText: plainText(item.entry),
  }));
}

// A note as Zotero has it.
interface ObservedNote {
  readonly itemKey: string;
  readonly noteKey: string;
  readonly version: number;
  readonly text: string;
  readonly plain: boolean;
}

function readNoteValues(note: ZoteroNote): ObservedNote {
  return {
    ...noteFromHtml(note.html),
    itemKey: note.parentItem,
    noteKey: note.key,
    version: note.version,
  };
}

// The notes of these items, each with its place under its item.
function positionNotes<Note extends ObservedNote>(
  notes: Iterable<Note>,
  items: ReadonlySet<string>,
): (Note & { readonly position: number })[] {
  const counts = new Map<string, number>();
  const positioned: (Note & { readonly position: number })[] = [];
  for (const note of notes) {
    if (!items.has(note.itemKey)) {
      continue;
    }
    const position = counts.get(note.itemKey) ?? 0;
    counts.set(note.itemKey, position + 1);
    positioned.push({ ...note, position });
  }
  return positioned;
}

export type { ObservedNote, SyncedReference, SyncedReferenceValues };
export { positionNotes, readNoteValues, referenceValues };
