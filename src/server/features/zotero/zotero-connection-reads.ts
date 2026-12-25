import { cacheLife } from "next/cache";
import type {
  CollectionNode,
  ZoteroConnection,
  ZoteroSetup,
} from "@/domain/features/zotero/zotero-setup.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import {
  readCollections,
  type ZoteroCollection,
} from "@/server/features/zotero/api/zotero-library.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { isNextServer, readZoteroClientIfSet } from "@/server/shared/env.ts";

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
  const connection: ZoteroConnection = { username: key.username };
  try {
    const collections = collectionTree(await readCollections(key));
    return { kind: "connected", connection, collections };
  } catch (error) {
    if (!(error instanceof ZoteroError)) {
      throw error;
    }
    if (error.kind === "access-ended") {
      return { kind: "not-connected" };
    }
    return {
      kind: "connected",
      connection,
      collections: error.kind === "too-large" ? "too-many" : "unavailable",
    };
  }
}

export { readZoteroSetup };
