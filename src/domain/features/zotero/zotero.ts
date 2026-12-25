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

const ENTRY_RUN = z.object({
  text: z.string(),
  italic: z.boolean(),
});
type EntryRun = z.infer<typeof ENTRY_RUN>;
const WORKS_CITED_ENTRY = z.array(ENTRY_RUN);
type WorksCitedEntry = z.infer<typeof WORKS_CITED_ENTRY>;

const ZOTERO_KEY_FORM = /^[A-Z0-9]{8}$/u;
const ZOTERO_KEY = z.string().regex(ZOTERO_KEY_FORM);

type Unavailable = (typeof UNAVAILABLE_REASONS)[number];
type SyncProblem = (typeof SYNC_PROBLEMS)[number];

type ImportProblem = Exclude<SyncProblem, "other-account" | "site-fault">;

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
