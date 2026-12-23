// The words and shapes of Zotero List passages that the reads, the writes,
// the sync, the actions and the pages share: a reference's Works Cited entry,
// why a collection is unavailable and how a sync went.
import { z } from "zod";

const ZOTERO_REFERENCE_ID = z.guid().toLowerCase().brand<"ZoteroReferenceId">();
type ZoteroReferenceId = z.infer<typeof ZOTERO_REFERENCE_ID>;

const REFERENCE_CHANGE = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("mark"),
    id: ZOTERO_REFERENCE_ID,
    checked: z.boolean(),
  }),
  z.object({
    kind: z.literal("bury"),
    id: ZOTERO_REFERENCE_ID,
    buried: z.boolean(),
  }),
  z.object({
    kind: z.literal("move"),
    id: ZOTERO_REFERENCE_ID,
    before: ZOTERO_REFERENCE_ID.optional(),
  }),
]);
type ReferenceChange = z.input<typeof REFERENCE_CHANGE>;

// One run of a Works Cited entry's text, italic or not. An entry is its
// runs in order.
const ENTRY_RUN = z.object({
  text: z.string(),
  italic: z.boolean(),
});
type EntryRun = z.infer<typeof ENTRY_RUN>;
const WORKS_CITED_ENTRY = z.array(ENTRY_RUN);
type WorksCitedEntry = z.infer<typeof WORKS_CITED_ENTRY>;

// Eight capitals and digits, as Zotero writes an object's key.
const ZOTERO_KEY_FORM = /^[A-Z0-9]{8}$/u;
// A Zotero collection's or item's key.
const ZOTERO_KEY = z.string().regex(ZOTERO_KEY_FORM);

// Why a list's collection can't be reached: the Zotero connection ended,
// the collection is gone, or the owner connected another Zotero account.
const UNAVAILABLE = z.enum([
  "access-ended",
  "collection-missing",
  "other-account",
]);
type Unavailable = z.infer<typeof UNAVAILABLE>;

// Why a sync failed: an unavailable collection; Zotero not answering;
// another sync of the list already running; or a site with no Zotero
// client.
const SYNC_PROBLEM = z.enum([
  ...UNAVAILABLE.options,
  "zotero-unavailable",
  "already-syncing",
  "not-configured",
]);
type SyncProblem = z.infer<typeof SYNC_PROBLEM>;

// How a list's latest sync went.
const SYNC_RESULT = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("synced"), at: z.iso.datetime() }),
  z.object({
    kind: z.literal("failed"),
    at: z.iso.datetime(),
    problem: SYNC_PROBLEM,
  }),
]);
type SyncResult = z.infer<typeof SYNC_RESULT>;

export type {
  EntryRun,
  ReferenceChange,
  SyncProblem,
  SyncResult,
  Unavailable,
  WorksCitedEntry,
  ZoteroReferenceId,
};
export {
  REFERENCE_CHANGE,
  SYNC_PROBLEM,
  SYNC_RESULT,
  UNAVAILABLE,
  WORKS_CITED_ENTRY,
  ZOTERO_KEY,
  ZOTERO_REFERENCE_ID,
};
