import { doesEntryMatch } from "@/components/features/zotero/entry-search.ts";
import { romanNumeral } from "@/components/features/zotero/roman-numeral.ts";
import type {
  ReferenceChange,
  ZoteroReferenceId,
} from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";

// What one person's view of a Zotero List passage leaves out. The
// filters are that page's own: other people in the quest and Zotero never
// see them.
interface ReferenceFilters {
  // Leave out every reference shown as checked.
  readonly hideChecked: boolean;
  // Leave out every reference without a note.
  readonly withNotes: boolean;
  // Leave out every reference shown as checked that has no note.
  readonly uncheckedOrNotes: boolean;
}

const NO_FILTERS: ReferenceFilters = {
  hideChecked: false,
  withNotes: false,
  uncheckedOrNotes: false,
};

// How many of the filters are on.
function filtersOn({
  hideChecked,
  withNotes,
  uncheckedOrNotes,
}: ReferenceFilters): number {
  return Number(hideChecked) + Number(withNotes) + Number(uncheckedOrNotes);
}

// The reference's checkmark as the page shows it: a change waiting for the
// next sync, else the checkmark Zotero had at the last sync.
function isShownChecked(reference: ZoteroReference): boolean {
  return reference.pending ?? reference.checked ?? false;
}

function isKeptInView(
  reference: ZoteroReference,
  { hideChecked, withNotes, uncheckedOrNotes }: ReferenceFilters,
): boolean {
  const isChecked = isShownChecked(reference);
  const hasNotes = reference.notes.length > 0;
  if (hideChecked && isChecked) {
    return false;
  }
  if (hasNotes) {
    return true;
  }
  return !(withNotes || (uncheckedOrNotes && isChecked));
}

// The references a search leaves, and of those, the ones the filters leave
// in view, each in the list's order. Waiting checkmarks and notes count as
// the page shows them.
function referencesInView(
  references: readonly ZoteroReference[],
  search: string,
  filters: ReferenceFilters,
): {
  readonly searched: readonly ZoteroReference[];
  readonly inView: readonly ZoteroReference[];
} {
  let searched = references;
  if (search.trim() !== "") {
    searched = references.filter((reference) =>
      doesEntryMatch(reference.entry, search),
    );
  }
  let inView = searched;
  if (filtersOn(filters) > 0) {
    inView = searched.filter((reference) => isKeptInView(reference, filters));
  }
  return { searched, inView };
}

// The list and its Buried section, each in saved order.
function splitReferences<Reference extends { readonly buried: boolean }>(
  references: readonly Reference[],
): {
  readonly open: readonly Reference[];
  readonly buried: readonly Reference[];
} {
  const open: Reference[] = [];
  const buried: Reference[] = [];
  for (const reference of references) {
    if (reference.buried) {
      buried.push(reference);
    } else {
      open.push(reference);
    }
  }
  return { open, buried };
}

// The rubric numeral of each reference's notes, counted down the list in
// view: the first reference's notes are i and ii, the next one's iii.
function noteNumerals(
  references: readonly ZoteroReference[],
): ReadonlyMap<ZoteroReferenceId, readonly string[]> {
  const numerals = new Map<ZoteroReferenceId, readonly string[]>();
  let count = 0;
  for (const reference of references) {
    const first = count + 1;
    numerals.set(
      reference.id,
      reference.notes.map((_note, index) => romanNumeral(first + index)),
    );
    count += reference.notes.length;
  }
  return numerals;
}

function withMove(
  references: readonly ZoteroReference[],
  { id, before }: Extract<ReferenceChange, { kind: "move" }>,
): readonly ZoteroReference[] {
  const moved = references.find((reference) => reference.id === id);
  if (moved === undefined) {
    return references;
  }
  const rest = references.filter((reference) => reference.id !== id);
  let at = rest.findIndex((reference) => reference.id === before);
  if (at < 0) {
    at = rest.length;
  }
  return [...rest.slice(0, at), moved, ...rest.slice(at)];
}

// The references as the page shows them while a change saves.
function withReferenceChange(
  references: readonly ZoteroReference[],
  change: ReferenceChange,
): readonly ZoteroReference[] {
  if (change.kind === "move") {
    return withMove(references, change);
  }
  return references.map((reference) => {
    if (reference.id !== change.id) {
      return reference;
    }
    if (change.kind === "bury") {
      return { ...reference, buried: change.buried };
    }
    // Back to the checkmark Zotero has, nothing waits for the next sync.
    if (change.checked === reference.checked) {
      return { ...reference, pending: undefined };
    }
    return { ...reference, pending: change.checked };
  });
}

export type { ReferenceFilters };
export {
  filtersOn,
  isShownChecked,
  NO_FILTERS,
  noteNumerals,
  referencesInView,
  splitReferences,
  withReferenceChange,
};
