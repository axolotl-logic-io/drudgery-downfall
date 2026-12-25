const UNAVAILABLE_REASONS = [
  "access-ended",
  "collection-missing",
  "other-account",
] as const;

const SYNC_PROBLEMS = [
  ...UNAVAILABLE_REASONS,
  "zotero-unavailable",
  "zotero-busy",
  "collection-too-large",
  "site-fault",
] as const;

const MOST_ZOTERO_OBJECTS = 10_000;

const ZOTERO_KEYS_URL = "https://www.zotero.org/settings/keys";

export {
  MOST_ZOTERO_OBJECTS,
  SYNC_PROBLEMS,
  UNAVAILABLE_REASONS,
  ZOTERO_KEYS_URL,
};
