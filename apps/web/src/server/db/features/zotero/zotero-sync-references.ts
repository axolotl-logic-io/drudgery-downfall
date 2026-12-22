// What finishing a sync does to a Zotero List passage's references: a
// successful one replaces them with the collection's items, and a failed one
// records the checkmarks Zotero confirmed. Both keep a mark made while the
// sync ran.

import { and, eq, notInArray, sql } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import type { ReferenceRow } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import {
  editAfterSync,
  type SyncEnd,
  type SyncStart,
} from "@/server/db/features/zotero/zotero-sync-state.ts";
import {
  referenceValues,
  type SyncedReference,
} from "@/server/db/features/zotero/zotero-synced-values.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { zoteroReferenceOwnedBy } from "@/server/db/shared/owner-scope.ts";
import { essayCitations } from "@/server/db/tables/essays.ts";
import { zoteroReferences } from "@/server/db/tables/zotero.ts";

type ReferenceValues = typeof zoteroReferences.$inferInsert;

// Each item's place once a sync leaves the list: its Works Cited place, or
// once someone reordered the list, its place among the references the list
// keeps, given in their order, with items new to the list after them in
// Works Cited order.
function syncedPlaces(
  items: readonly SyncedReference[],
  kept: readonly ReferenceRow[] | undefined,
): ReadonlyMap<string, number> {
  if (kept === undefined) {
    return new Map(items.map(({ key }, index) => [key, index]));
  }
  const places = new Map(kept.map(({ itemKey }, index) => [itemKey, index]));
  for (const { key } of items) {
    if (!places.has(key)) {
      places.set(key, places.size);
    }
  }
  return places;
}

// The references a successful sync leaves, with the list's rows by item.
function importedReferences(
  start: SyncStart,
  items: readonly SyncedReference[],
  current: readonly ReferenceRow[],
  isReordered: boolean,
): (readonly [ReferenceRow | undefined, ReferenceValues])[] {
  const byKey = new Map(current.map((row) => [row.itemKey, row]));
  let kept: readonly ReferenceRow[] | undefined;
  if (isReordered) {
    kept = current;
  }
  const places = syncedPlaces(items, kept);
  return referenceValues(start, items).map((value) => [
    byKey.get(value.itemKey),
    { ...value, position: places.get(value.itemKey) ?? value.position },
  ]);
}

// Merges what the sync found and did into the list's references, and answers
// how many marks still wait. The caller holds the list.
async function applyReferences(
  tx: Transaction,
  owner: UserId,
  {
    start,
    reordered,
  }: { readonly start: SyncStart; readonly reordered: boolean },
  end: SyncEnd,
): Promise<number> {
  const inList = and(
    eq(zoteroReferences.listId, start.listId),
    zoteroReferenceOwnedBy(owner),
  );
  if (end.kind === "synced") {
    await tx.delete(zoteroReferences).where(
      and(
        inList,
        notInArray(
          zoteroReferences.itemKey,
          end.items.map(({ key }) => key),
        ),
      ),
    );
  }
  const current = await tx
    .select()
    .from(zoteroReferences)
    .where(inList)
    .orderBy(zoteroReferences.position, zoteroReferences.id)
    .for("update");
  const revisions = new Map(
    start.references.map(({ id, markRevision }) => [id, markRevision]),
  );
  // Whether a failed sync still handled the item's mark.
  function isSettled({ itemKey }: ReferenceRow): boolean {
    return end.confirmed.has(itemKey) || end.skipped.has(itemKey);
  }
  // The reference with its settled checkmark, and the mark that waits beside
  // it.
  function settledReference(
    row: ReferenceRow | undefined,
    values: ReferenceValues,
  ): ReferenceValues {
    if (row === undefined) {
      return { ...values, pending: null };
    }
    return {
      ...values,
      pending: editAfterSync(
        row.pending ?? row.checked,
        row.markRevision,
        revisions.get(row.id),
        values.checked ?? null,
      ),
    };
  }

  let written: ReferenceValues[];
  let waiting = 0;
  if (end.kind === "synced") {
    written = importedReferences(start, end.items, current, reordered).map(
      ([row, values]) => settledReference(row, values),
    );
  } else {
    written = current.filter(isSettled).map((row) =>
      settledReference(row, {
        ...row,
        checked: end.confirmed.get(row.itemKey) ?? row.checked,
      }),
    );
    waiting = current.filter(
      (row) => row.pending !== null && !isSettled(row),
    ).length;
  }
  if (written.length > 0) {
    await tx
      .insert(zoteroReferences)
      .values(written)
      .onConflictDoUpdate({
        target: [zoteroReferences.listId, zoteroReferences.itemKey],
        set: {
          position: sql`excluded.position`,
          entry: sql`excluded.entry`,
          searchText: sql`excluded.search_text`,
          defaultCitationText: sql`excluded.default_citation_text`,
          href: sql`excluded.href`,
          checked: sql`excluded.checked`,
          pending: sql`excluded.pending`,
        },
        setWhere: zoteroReferenceOwnedBy(owner),
      });
  }
  if (end.kind === "synced") {
    await tx
      .update(essayCitations)
      .set({
        defaultText: sql`coalesce(${zoteroReferences.defaultCitationText}, ${essayCitations.defaultText})`,
        worksCited: zoteroReferences.entry,
        referenceHref: zoteroReferences.href,
      })
      .from(zoteroReferences)
      .where(and(inList, eq(essayCitations.referenceId, zoteroReferences.id)));
  }
  return waiting + written.filter(({ pending }) => pending !== null).length;
}

export { applyReferences };
