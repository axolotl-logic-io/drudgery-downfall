// The rows that what a sync or an import read in Zotero makes: references
// in their order, and notes in their order under each reference.

import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { WorksCitedEntry } from "@/domain/zotero/zotero.ts";
import type { zoteroReferences } from "@/server/db/tables/zotero.ts";
import type { ZoteroNote } from "@/server/infrastructure/zotero/zotero-library-notes.ts";
import { noteFromHtml } from "@/shared/text/zotero/note-text.ts";
import { plainText } from "@/shared/text/zotero/works-cited.ts";

// A bibliographic item as its reference keeps it.
interface SyncedReference {
  readonly defaultCitationText: string | null;
  readonly key: string;
  readonly entry: WorksCitedEntry;
  readonly href: string | undefined;
  readonly checked: boolean | null;
}

function referenceValues(
  {
    questId,
    listId,
  }: { readonly questId: GrimoireId; readonly listId: PassageId },
  items: readonly SyncedReference[],
): (typeof zoteroReferences.$inferInsert)[] {
  return items.map(({ key, ...item }, position) => ({
    ...item,
    questId,
    listId,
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

export type { ObservedNote, SyncedReference };
export { positionNotes, readNoteValues, referenceValues };
