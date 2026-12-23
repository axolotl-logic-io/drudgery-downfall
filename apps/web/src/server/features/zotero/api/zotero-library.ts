// What Drudgery's Downfall reads and changes in a personal Zotero library: its
// collections, and the bibliographic items in one with their Works Cited
// entries and tags. The items' notes are in zotero-library-notes.ts.

import { z } from "zod";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { entryFromBib } from "@/server/features/zotero/api/works-cited.ts";
import {
  allPages,
  apiJson,
  changeItem,
  itemJson,
  libraryPath,
  parsed,
  type ZoteroKey,
} from "@/server/features/zotero/api/zotero-request.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

// The Works Cited style: Zotero's name for MLA's CSL style.
const STYLE = "modern-language-association";
// Item types that hold no bibliographic work of their own.
const NOT_WORKS: ReadonlySet<string> = new Set([
  "attachment",
  "annotation",
  "note",
]);

interface ZoteroCollection {
  readonly key: string;
  readonly name: string;
  // The key of the collection it is in, if any.
  readonly parent: string | undefined;
  // How many items are directly in it, if Zotero said.
  readonly count: number | undefined;
}

interface ZoteroTag {
  readonly tag: string;
  readonly type?: number | undefined;
}

// A bibliographic item directly in a collection.
interface ZoteroItem {
  readonly key: string;
  readonly version: number;
  readonly entry: WorksCitedEntry;
  readonly defaultCitationText: string | null;
  // The item's page on zotero.org, if Zotero gave one.
  readonly href: string | undefined;
  readonly tags: readonly ZoteroTag[];
  readonly collections: readonly string[];
}

const COLLECTION_RESPONSE = z.object({
  key: z.string(),
  meta: z.object({ numItems: z.number().int().optional() }).optional(),
  data: z.object({
    name: z.string(),
    parentCollection: z.union([z.string(), z.literal(false)]).optional(),
  }),
});

const HTTP_LINK = z.url({ protocol: /^https?$/u });

const ITEM_RESPONSE = z.object({
  key: z.string(),
  version: z.number().int(),
  links: z
    .object({
      alternate: z.object({ href: z.string() }).optional(),
    })
    .optional(),
  bib: z.string().optional(),
  citation: z.string().optional(),
  data: z.object({
    itemType: z.string(),
    tags: z
      .array(z.object({ tag: z.string(), type: z.number().int().optional() }))
      .default([]),
    collections: z.array(z.string()).default([]),
  }),
});

// Every collection in the personal library, subcollections included.
async function readCollections(key: ZoteroKey): Promise<ZoteroCollection[]> {
  const operation = "readCollections";
  const objects = await allPages(operation, key.apiKey, {
    path: `${libraryPath(key)}/collections`,
    query: {},
  });
  return objects.map((object) => {
    const collection = parsed(operation, COLLECTION_RESPONSE, object);
    let parent: string | undefined;
    if (typeof collection.data.parentCollection === "string") {
      parent = collection.data.parentCollection;
    }
    return {
      key: collection.key,
      name: collection.data.name,
      parent,
      count: collection.meta?.numItems,
    };
  });
}

// The collection's name; missing when it is gone.
async function readCollectionName(
  key: ZoteroKey,
  collectionKey: string,
): Promise<string> {
  const operation = "readCollectionName";
  const { body } = await apiJson(
    operation,
    key.apiKey,
    `${libraryPath(key)}/collections/${encodeURIComponent(collectionKey)}`,
  );
  return parsed(operation, COLLECTION_RESPONSE, body).data.name;
}

function citationFromZotero(html: string | undefined): string | null {
  let text = plainText(entryFromBib(html ?? ""));
  if (text.startsWith("(") && text.endsWith(")")) {
    text = text.slice(1, -1).trim();
  }
  return text || null;
}

function toItem(operation: string, object: unknown): ZoteroItem | undefined {
  const item = parsed(operation, ITEM_RESPONSE, object);
  if (NOT_WORKS.has(item.data.itemType)) {
    return undefined;
  }
  return {
    key: item.key,
    version: item.version,
    entry: entryFromBib(item.bib ?? ""),
    defaultCitationText: citationFromZotero(item.citation),
    href: HTTP_LINK.safeParse(item.links?.alternate?.href).data,
    tags: item.data.tags,
    collections: item.data.collections,
  };
}

const ITEM_QUERY: Readonly<Record<string, string>> = {
  format: "json",
  include: "bib,citation,data",
  style: STYLE,
};

// The bibliographic items directly in the collection, with their Works
// Cited entries; missing when the collection is gone.
async function readCollectionItems(
  key: ZoteroKey,
  collectionKey: string,
): Promise<ZoteroItem[]> {
  const operation = "readCollectionItems";
  const objects = await allPages(operation, key.apiKey, {
    path: `${libraryPath(key)}/collections/${encodeURIComponent(collectionKey)}/items/top`,
    query: ITEM_QUERY,
  });
  return objects.flatMap((object) => toItem(operation, object) ?? []);
}

// The item as it is now, or undefined when it is gone.
async function readItem(
  key: ZoteroKey,
  itemKey: string,
): Promise<ZoteroItem | undefined> {
  const operation = "readItem";
  const item = await itemJson(operation, key, itemKey, ITEM_QUERY);
  if (item === undefined) {
    return undefined;
  }
  return toItem(operation, item);
}

// Gives the item exactly these tags, if it is still at the version it was
// read at: "changed" when someone changed it since, or "missing" when it is
// gone.
async function writeTags(
  key: ZoteroKey,
  item: ZoteroItem,
  tags: readonly ZoteroTag[],
): Promise<"saved" | "changed" | "missing"> {
  const answer = await changeItem("writeTags", key, item, { tags });
  if (typeof answer === "string") {
    return answer;
  }
  return "saved";
}

export type { ZoteroCollection, ZoteroItem, ZoteroTag };
export {
  readCollectionItems,
  readCollectionName,
  readCollections,
  readItem,
  writeTags,
};
