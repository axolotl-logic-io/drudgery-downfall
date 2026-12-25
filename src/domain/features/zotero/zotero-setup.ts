import { z } from "zod";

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
      readonly collections:
        | readonly CollectionNode[]
        | "too-many"
        | "unavailable";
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

export type { CollectionNode, ZoteroConnection, ZoteroOutcome, ZoteroSetup };
export { ZOTERO_OUTCOME };
