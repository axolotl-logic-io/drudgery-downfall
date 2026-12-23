// What finishing a sync makes of a Zotero List passage's references: a
// successful one replaces them with the collection's items, and a failed one
// records the checkmarks Zotero confirmed. Both keep a mark made while the
// sync ran.

import type { LockedReference } from "@/server/db/features/zotero/zotero-sync-locks.ts";
import {
  editAfterSync,
  type SyncEnd,
  type SyncStart,
} from "@/server/db/features/zotero/zotero-sync-state.ts";
import {
  referenceValues,
  type SyncedReference,
  type SyncedReferenceValues,
} from "@/server/db/features/zotero/zotero-synced-values.ts";

// The checkmarks that a failed sync settled, by item.
interface SettledMark {
  readonly itemKey: string;
  readonly checked: boolean | null;
  readonly pending: boolean | null;
}

// How a sync leaves the references, and how many marks still wait.
type ReferenceChanges = {
  readonly waiting: number;
} & (
  | {
      readonly kind: "replaced";
      readonly values: readonly SyncedReferenceValues[];
    }
  | { readonly kind: "settled"; readonly marks: readonly SettledMark[] }
);

// Each item's place once a sync leaves the list: its Works Cited place, or
// once someone reordered the list, its place among the references the list
// keeps, given in their order, with items new to the list after them in
// Works Cited order.
function syncedPlaces(
  items: readonly SyncedReference[],
  kept: readonly LockedReference[] | undefined,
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

// A reference's checkmark as the sync settled it, with the mark that still
// waits beside it.
function settledMark<Values extends { readonly checked: boolean | null }>(
  row: LockedReference | undefined,
  revisions: ReadonlyMap<string, number>,
  values: Values,
): Values & { readonly pending: boolean | null } {
  if (row === undefined) {
    return { ...values, pending: null };
  }
  return {
    ...values,
    pending: editAfterSync(
      row.pending ?? row.checked,
      row.markRevision,
      revisions.get(row.id),
      values.checked,
    ),
  };
}

function countWaiting(
  marks: readonly { readonly pending: boolean | null }[],
): number {
  return marks.filter(({ pending }) => pending !== null).length;
}

// Merges what the sync found and did into the list's references, given in
// the list's order.
function mergeReferences(
  start: SyncStart,
  end: SyncEnd,
  {
    references,
    reordered,
  }: {
    readonly references: readonly LockedReference[];
    readonly reordered: boolean;
  },
): ReferenceChanges {
  const revisions = new Map(
    start.references.map(({ id, markRevision }) => [id, markRevision]),
  );
  if (end.kind === "synced") {
    const byKey = new Map(references.map((row) => [row.itemKey, row]));
    let kept: readonly LockedReference[] | undefined;
    if (reordered) {
      const items = new Set(end.items.map(({ key }) => key));
      kept = references.filter(({ itemKey }) => items.has(itemKey));
    }
    const places = syncedPlaces(end.items, kept);
    const values = referenceValues(end.items).map((value) =>
      settledMark(byKey.get(value.itemKey), revisions, {
        ...value,
        position: places.get(value.itemKey) ?? value.position,
      }),
    );
    return { kind: "replaced", values, waiting: countWaiting(values) };
  }
  // Whether the failed sync still handled the item's mark.
  function isSettled({ itemKey }: LockedReference): boolean {
    return end.confirmed.has(itemKey) || end.skipped.has(itemKey);
  }
  const marks = references.filter(isSettled).map((row) =>
    settledMark(row, revisions, {
      itemKey: row.itemKey,
      checked: end.confirmed.get(row.itemKey) ?? row.checked,
    }),
  );
  const others = references.filter((row) => !isSettled(row));
  return {
    kind: "settled",
    marks,
    waiting: countWaiting(marks) + countWaiting(others),
  };
}

export type { ReferenceChanges };
export { mergeReferences };
