// Why a passage's collection can't be reached: the Zotero connection ended, the
// collection is gone, or the owner connected another Zotero account.
const UNAVAILABLE_REASONS = [
  "access-ended",
  "collection-missing",
  "other-account",
] as const;

// Why a sync failed: an unavailable collection; Zotero not answering; Zotero
// asking for fewer requests; a collection with more than MOST_ZOTERO_OBJECTS
// items; or a fault in this site.
const SYNC_PROBLEMS = [
  ...UNAVAILABLE_REASONS,
  "zotero-unavailable",
  "zotero-busy",
  "collection-too-large",
  "site-fault",
] as const;

// The most items of a collection, or collections of a library, that the site
// reads from Zotero.
const MOST_ZOTERO_OBJECTS = 10_000;

// Where a person sees and revokes their Zotero keys.
const ZOTERO_KEYS_URL = "https://www.zotero.org/settings/keys";

export {
  MOST_ZOTERO_OBJECTS,
  SYNC_PROBLEMS,
  UNAVAILABLE_REASONS,
  ZOTERO_KEYS_URL,
};
