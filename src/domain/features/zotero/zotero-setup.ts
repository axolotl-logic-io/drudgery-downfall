// What Zotero setup shows the owner: their connection, which holds no key,
// and the collections of their library. The browser imports this module, so
// it imports nothing server-only.

import { z } from "zod";

// A user's Zotero connection, as their pages show it.
interface ZoteroConnection {
  readonly username: string;
}

// A collection with its subcollections, by name.
interface CollectionNode {
  readonly key: string;
  readonly name: string;
  // How many items are directly in it, if Zotero said.
  readonly count: number | undefined;
  readonly children: readonly CollectionNode[];
}

// What Zotero setup shows: the connection, if any, and its collections,
// or why they can't be listed: the library has more than MOST_ZOTERO_OBJECTS
// (src/constants/features/zotero/zotero.ts), or Zotero couldn't list them now.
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

// How connecting went, in the address that the user comes back to from Zotero:
// connected; connected, but Zotero didn't confirm that it revoked the earlier
// key; refused, because the key can't read the library; failed; failed because
// of a fault in this site; or not finished, because the user was signed out.
// "access-ended" is for an owner whose import found that their connection had
// ended.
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
