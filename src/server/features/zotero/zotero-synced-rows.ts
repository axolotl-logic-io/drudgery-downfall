// The parts of a statement that save a passage's references, which an import
// adds and a sync replaces. They take the rows from one JSON value, so a
// passage of any length takes the same statement. They write into the passage
// of the statement's part named passage, whose columns are id, grimoire_id and
// reordered, and write nothing when that part is empty.

import { type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import type { ZoteroItem } from "@/server/features/zotero/api/zotero-library.ts";
import { zoteroReferenceOwnedBy } from "@/server/shared/db/owner-scope.ts";

// The parts item and saved_references, for the collection's items in Works
// Cited order. An item that the passage has already keeps its reference's id,
// checkmark and Burial, and its entry when Zotero sent none. Its row changes
// only when the item does. In a reordered passage the references it keeps stay
// in their order, with new ones after them.
function referenceParts(owner: UserId, items: readonly ZoteroItem[]): SQL[] {
  const values = items.map((item, place) => ({ ...item, place }));
  return [
    sql`item as materialized (
      select * from jsonb_to_recordset(${JSON.stringify(values)}::jsonb) as item (
        key text, place integer, entry jsonb, "defaultCitationText" text,
        href text
      )
    )`,
    sql`saved_references as (
      insert into zotero_references (
        grimoire_id, passage_id, item_key, position, entry,
        default_citation_text, href
      )
      select passage.grimoire_id, passage.id, item.key,
        row_number() over (order by kept.position, kept.id, item.place) - 1,
        item.entry, item."defaultCitationText", item.href
      from passage cross join item
      left join zotero_references kept
        on passage.reordered and kept.passage_id = passage.id and kept.item_key = item.key
      on conflict (passage_id, item_key) do update set
        position = excluded.position,
        entry = coalesce(nullif(excluded.entry, '[]'::jsonb), zotero_references.entry),
        default_citation_text = excluded.default_citation_text,
        href = excluded.href
      where ${zoteroReferenceOwnedBy(owner)} and (
        zotero_references.position, zotero_references.entry,
        zotero_references.default_citation_text, zotero_references.href
      ) is distinct from (
        excluded.position,
        coalesce(nullif(excluded.entry, '[]'::jsonb), zotero_references.entry),
        excluded.default_citation_text, excluded.href
      )
    )`,
  ];
}

export { referenceParts };
