// What Zotero setup shows the owner: their connection, which holds no key,
// and the collections of their library. The browser imports this module, so
// it imports nothing server-only.

import { z } from "zod";
import type { SealedConnection } from "@/server/features/zotero/zotero-sealed-keys.ts";

// A user's Zotero connection, as their pages show it.
type ZoteroConnection = Pick<SealedConnection, "username">;

// A collection with its subcollections, by name.
interface CollectionNode {
  readonly key: string;
  readonly name: string;
  // How many items are directly in it, if Zotero said.
  readonly count: number | undefined;
  readonly children: readonly CollectionNode[];
}

// What Zotero setup shows: the connection, if any, and its collections,
// unless Zotero couldn't list them now.
type ZoteroSetup =
  | { readonly kind: "not-configured" }
  | { readonly kind: "not-connected" }
  | {
      readonly kind: "connected";
      readonly connection: ZoteroConnection;
      readonly collections: readonly CollectionNode[] | undefined;
    };

// How connecting went, in the address that the user comes back to from Zotero:
// connected; connected, but Zotero didn't confirm that it revoked the earlier
// key; refused, because the key can't read the library; failed; or failed
// because of a fault in this site. "access-ended" is for an owner whose import
// found that their connection had ended.
const ZOTERO_OUTCOME = z.enum([
  "connected",
  "earlier-key-kept",
  "no-library",
  "failed",
  "site-fault",
  "access-ended",
]);
type ZoteroOutcome = z.infer<typeof ZOTERO_OUTCOME>;

export type { CollectionNode, ZoteroConnection, ZoteroOutcome, ZoteroSetup };
export { ZOTERO_OUTCOME };
