import { doesEntryMatch } from "@/components/features/zotero/entry-search.ts";
import type {
  CitationCollection,
  CitationReference,
} from "@/domain/features/essays/citation.ts";

function matchingReferences(
  collections: readonly CitationCollection[],
  search: string,
): {
  readonly groups: readonly CitationCollection[];
  readonly buried: readonly CitationCollection[];
  readonly buriedCount: number;
} {
  const seen = new Set<string>();
  const buriedMatches = new Map<string, CitationReference>();
  const groups = collections.map((collection) => ({
    ...collection,
    references: collection.references.filter((reference) => {
      if (
        seen.has(reference.work) ||
        !doesEntryMatch(reference.entry, search)
      ) {
        return false;
      }
      if (reference.buried) {
        if (!buriedMatches.has(reference.work)) {
          buriedMatches.set(reference.work, reference);
        }
        return false;
      }
      seen.add(reference.work);
      return true;
    }),
  }));
  // Without a search, buried references stay out unless nothing else shows.
  const areBuriedListed = search.trim() !== "" || seen.size === 0;
  const buried = collections.map((collection) => ({
    ...collection,
    references: collection.references.filter(
      (reference) =>
        areBuriedListed &&
        buriedMatches.get(reference.work) === reference &&
        !seen.has(reference.work),
    ),
  }));
  return {
    groups,
    buried,
    buriedCount: buried.reduce(
      (count, group) => count + group.references.length,
      0,
    ),
  };
}

export { matchingReferences };
