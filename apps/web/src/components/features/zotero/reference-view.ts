import { doesEntryMatch } from "@/components/features/zotero/entry-search.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";

// The references a search leaves, and of those, the ones that hiding the
// checked ones leaves in view, each in the list's order.
function referencesInView(
  references: readonly ZoteroReference[],
  search: string,
  isHidingChecked: boolean,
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
  if (isHidingChecked) {
    inView = searched.filter(({ checked }) => !checked);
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
    return { ...reference, checked: change.checked };
  });
}

export { referencesInView, splitReferences, withReferenceChange };
