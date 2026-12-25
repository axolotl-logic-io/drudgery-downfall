// The words and shapes of Zotero List passages that the reads, the writes,
// the sync, the actions and the pages share: a reference's Works Cited entry,
// why a collection is unavailable and why a sync failed.
import { z } from "zod";
import {
  type SYNC_PROBLEMS,
  UNAVAILABLE_REASONS,
} from "@/constants/features/zotero/zotero.ts";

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

type Unavailable = (typeof UNAVAILABLE_REASONS)[number];
type SyncProblem = (typeof SYNC_PROBLEMS)[number];

// Why a collection couldn't be read, which stops an import as well as a sync.
type ImportProblem = Exclude<SyncProblem, "other-account" | "site-fault">;

// Whether the problem is that the collection can't be reached.
function isUnavailable(problem: SyncProblem): problem is Unavailable {
  const reasons: readonly SyncProblem[] = UNAVAILABLE_REASONS;
  return reasons.includes(problem);
}

export type {
  EntryRun,
  ImportProblem,
  ReferenceChange,
  SyncProblem,
  Unavailable,
  WorksCitedEntry,
  ZoteroReferenceId,
};
export {
  isUnavailable,
  REFERENCE_CHANGE,
  WORKS_CITED_ENTRY,
  ZOTERO_KEY,
  ZOTERO_REFERENCE_ID,
};
