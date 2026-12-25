// Why a passage's collection can't be reached: the Zotero connection ended, the
// collection is gone, or the owner connected another Zotero account.
const UNAVAILABLE_REASONS = [
  "access-ended",
  "collection-missing",
  "other-account",
] as const;

// Why a sync failed: an unavailable collection; Zotero not answering; Zotero
// asking for fewer requests; or a fault in this site.
const SYNC_PROBLEMS = [
  ...UNAVAILABLE_REASONS,
  "zotero-unavailable",
  "zotero-busy",
  "site-fault",
] as const;

// Where a person sees and revokes their Zotero keys.
const ZOTERO_KEYS_URL = "https://www.zotero.org/settings/keys";

export { SYNC_PROBLEMS, UNAVAILABLE_REASONS, ZOTERO_KEYS_URL };
