import { z } from "zod";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import type { FormState } from "@/domain/shared/form-state.ts";

interface ZoteroConnection {
  readonly username: string;
}

interface CollectionNode {
  readonly key: string;
  readonly name: string;
  readonly count: number | undefined;
  readonly children: readonly CollectionNode[];
}

type ZoteroSetup =
  | { readonly kind: "not-configured" }
  | { readonly kind: "not-connected" }
  | {
      readonly kind: "connected";
      readonly connection: ZoteroConnection;
      readonly collections: readonly CollectionNode[] | "too-many" | "unavailable";
    };

const ZOTERO_OUTCOME = z.enum([
  "connected",
  "earlier-key-kept",
  "no-library",
  "failed",
  "site-fault",
  "signed-out",
  "access-ended",
]);
type ZoteroOutcome = z.infer<typeof ZOTERO_OUTCOME>;

type ZoteroFormState = FormState & {
  /** Fills the form in again where JavaScript doesn't run. */
  readonly draft?: Partial<Record<string, string>> | undefined;
};

interface DisconnectedZotero extends SavedAction {
  /** Zotero also deleted its key. */
  readonly revoked: boolean;
}

export type {
  CollectionNode,
  DisconnectedZotero,
  ZoteroConnection,
  ZoteroFormState,
  ZoteroOutcome,
  ZoteroSetup,
};
export { ZOTERO_OUTCOME };
