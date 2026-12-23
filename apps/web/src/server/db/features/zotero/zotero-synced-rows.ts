// The parts of a statement that save a list's references and notes, which an
// import adds and a sync replaces. Each part takes its rows from one JSON
// value, so a list of any length takes the same statement. They write into
// the list of the statement's part named list, whose columns are id and
// quest_id, and write nothing when that part is empty.

import { type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import type { SyncedReferenceValues } from "@/server/db/features/zotero/zotero-synced-values.ts";
import {
  zoteroNoteOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/db/shared/owner-scope.ts";

// A note as a sync leaves it. Only a note the list has already has an id.
interface SyncedNoteValues {
  readonly id?: string;
  readonly itemKey: string;
  readonly noteKey: string | null;
  readonly version: number | null;
  readonly position: number;
  readonly text: string;
  readonly plain: boolean;
  readonly pending?: string | null;
  readonly writtenBy?: string | null;
}

// The parts item and saved_references. An item that the list has already
// keeps its reference's id, its mark count and whether it is buried.
function referenceParts(
  owner: UserId,
  values: readonly SyncedReferenceValues[],
): SQL[] {
  return [
    sql`item as materialized (
      select * from jsonb_to_recordset(${JSON.stringify(values)}::jsonb) as item (
        "itemKey" text, position integer, entry jsonb, "searchText" text,
        "defaultCitationText" text, href text, checked boolean, pending boolean
      )
    )`,
    sql`saved_references as (
      insert into zotero_references (
        quest_id, list_id, item_key, position, entry, search_text,
        default_citation_text, href, checked, pending
      )
      select list.quest_id, list.id, item."itemKey", item.position, item.entry,
        item."searchText", item."defaultCitationText", item.href, item.checked,
        item.pending
      from list, item
      on conflict (list_id, item_key) do update set
        position = excluded.position,
        entry = excluded.entry,
        search_text = excluded.search_text,
        default_citation_text = excluded.default_citation_text,
        href = excluded.href,
        checked = excluded.checked,
        pending = excluded.pending
      where ${zoteroReferenceOwnedBy(owner)}
    )`,
  ];
}

// The parts note and saved_notes. They wait for the part named after, which
// deletes notes first: a note's Zotero key is unique in its list.
function noteParts(
  owner: UserId,
  values: readonly SyncedNoteValues[],
  after?: string,
): SQL[] {
  let isReady = sql`true`;
  if (after !== undefined) {
    isReady = sql`(select count(*) from ${sql.identifier(after)}) >= 0`;
  }
  return [
    sql`note as materialized (
      select * from jsonb_to_recordset(${JSON.stringify(values)}::jsonb) as note (
        id uuid, "itemKey" text, "noteKey" text, version integer,
        position integer, text text, plain boolean, pending text,
        "writtenBy" uuid
      )
    )`,
    sql`saved_notes as (
      insert into zotero_notes (
        id, quest_id, list_id, item_key, note_key, version, position, text,
        plain, pending, written_by
      )
      select coalesce(note.id, gen_random_uuid()), list.quest_id, list.id,
        note."itemKey", note."noteKey", note.version, note.position, note.text,
        note.plain, note.pending, note."writtenBy"
      from list, note
      where ${isReady}
      on conflict (id) do update set
        item_key = excluded.item_key,
        note_key = excluded.note_key,
        version = excluded.version,
        position = excluded.position,
        text = excluded.text,
        plain = excluded.plain,
        pending = excluded.pending,
        written_by = excluded.written_by
      where ${zoteroNoteOwnedBy(owner)}
    )`,
  ];
}

export type { SyncedNoteValues };
export { noteParts, referenceParts };
