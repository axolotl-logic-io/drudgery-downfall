// What Zotero setup shows the owner, with only display data in the cache. The
// connection's writes are in src/server/writes/zotero/zotero-connection.ts.
import { cacheLife } from "next/cache";
import { keepRead } from "@/server/infrastructure/db/read-cache.ts";
import {
  isNextServer,
  readZoteroClientIfSet,
} from "@/server/infrastructure/env.ts";
import {
  readCollections,
  type ZoteroCollection,
  ZoteroProblem,
} from "@/server/infrastructure/zotero/zotero-api.ts";
import { readZoteroKey } from "@/server/reads/zotero/zotero-key-reads.ts";
import type {
  CollectionNode,
  ZoteroConnection,
  ZoteroSetup,
} from "@/shared/contracts/zotero/zotero-setup.ts";
import type { UserId } from "@/shared/domain/ids.ts";

// Where the callback sends a user it cannot send back to where they were.
// Collections can change in Zotero without a Drudgery's Downfall write. Refresh
// them after a minute.
const COLLECTIONS_CACHE_LIFE = { revalidate: 60, expire: 300 };

const COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

function treeOf(
  collections: readonly ZoteroCollection[],
  parent: string | undefined,
): CollectionNode[] {
  return collections
    .filter((collection) => collection.parent === parent)
    .sort(
      (a, b) => COLLATOR.compare(a.name, b.name) || a.key.localeCompare(b.key),
    )
    .map(({ key, name, count }) => ({
      key,
      name,
      count,
      children: treeOf(collections, key),
    }));
}

// The collections of a library, each under its parent. A collection whose
// parent isn't in the library shows at the top.
function collectionTree(
  collections: readonly ZoteroCollection[],
): CollectionNode[] {
  const keys = new Set(collections.map(({ key }) => key));
  const rooted = collections.map((collection) => {
    if (collection.parent !== undefined && !keys.has(collection.parent)) {
      return { ...collection, parent: undefined };
    }
    return collection;
  });
  return treeOf(rooted, undefined);
}

// What Zotero setup shows the owner, with only display data in the cache.
async function readZoteroSetup(owner: UserId): Promise<ZoteroSetup> {
  "use cache";
  keepRead(owner, []);
  const key = await readZoteroKey(owner);
  if (key === undefined) {
    if (readZoteroClientIfSet() === undefined) {
      return { kind: "not-configured" };
    }
    return { kind: "not-connected" };
  }
  if (isNextServer()) {
    cacheLife(COLLECTIONS_CACHE_LIFE);
  }
  const connection: ZoteroConnection = {
    username: key.username,
    writeAccess: key.writeAccess,
  };
  try {
    const collections = collectionTree(await readCollections(key));
    return { kind: "connected", connection, collections };
  } catch (error) {
    if (!(error instanceof ZoteroProblem)) {
      throw error;
    }
    if (error.kind === "access-ended") {
      // Offer to reconnect. Sync and disconnect record the loss on saved
      // lists, outside the render.
      return { kind: "not-connected" };
    }
    return { kind: "connected", connection, collections: undefined };
  }
}

export { readZoteroSetup };
