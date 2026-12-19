// What Zotero setup shows the owner: their connection, which holds no key,
// and the collections of their library. The browser imports this module, so
// it imports nothing server-only.

// A user's Zotero connection, as their pages show it.
interface ZoteroConnection {
  readonly username: string;
  // Whether Drudgery's Downfall may change the library, as sending checkmark
  // changes does.
  readonly writeAccess: boolean;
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
// unless Zotero couldn't list them now.
type ZoteroSetup =
  | { readonly kind: "not-configured" }
  | { readonly kind: "not-connected" }
  | {
      readonly kind: "connected";
      readonly connection: ZoteroConnection;
      readonly collections: readonly CollectionNode[] | undefined;
    };

export type { CollectionNode, ZoteroConnection, ZoteroSetup };
