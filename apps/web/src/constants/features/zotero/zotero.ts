// Why a passage's collection can't be reached: the Zotero connection ended, the
// collection is gone, or the owner connected another Zotero account.
const UNAVAILABLE_REASONS = [
  "access-ended",
  "collection-missing",
  "other-account",
] as const;

export { UNAVAILABLE_REASONS };
