// Why a passage's collection can't be reached: the Zotero connection ended, the
// collection is gone, or the owner connected another Zotero account.
const UNAVAILABLE_REASONS = [
  "access-ended",
  "collection-missing",
  "other-account",
] as const;

// Where a person sees and revokes their Zotero keys.
const ZOTERO_KEYS_URL = "https://www.zotero.org/settings/keys";

export { UNAVAILABLE_REASONS, ZOTERO_KEYS_URL };
