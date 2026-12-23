// What Drudgery's Downfall reads in a personal Zotero library: its
// collections, and the bibliographic items in one with their Works Cited
// entries.

import { z } from "zod";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { entryFromBib } from "@/server/features/zotero/api/works-cited.ts";
import {
  allPages,
  apiJson,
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

// A bibliographic item directly in a collection.
interface ZoteroItem {
  readonly key: string;
  readonly entry: WorksCitedEntry;
  readonly defaultCitationText: string | null;
  // The item's page on zotero.org, if Zotero gave one.
  readonly href: string | undefined;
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
  links: z
    .object({
      alternate: z.object({ href: z.string() }).optional(),
    })
    .optional(),
  bib: z.string().optional(),
  citation: z.string().optional(),
  data: z.object({ itemType: z.string() }),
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
    const parent: string | undefined =
      typeof collection.data.parentCollection === "string"
        ? collection.data.parentCollection
        : undefined;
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
    entry: entryFromBib(item.bib ?? ""),
    defaultCitationText: citationFromZotero(item.citation),
    href: HTTP_LINK.safeParse(item.links?.alternate?.href).data,
  };
}

// The bibliographic items directly in the collection, with their Works
// Cited entries; missing when the collection is gone.
async function readCollectionItems(
  key: ZoteroKey,
  collectionKey: string,
): Promise<ZoteroItem[]> {
  const operation = "readCollectionItems";
  const objects = await allPages(operation, key.apiKey, {
    path: `${libraryPath(key)}/collections/${encodeURIComponent(collectionKey)}/items/top`,
    query: { format: "json", include: "bib,citation,data", style: STYLE },
  });
  return objects.flatMap((object) => toItem(operation, object) ?? []);
}

export type { ZoteroCollection, ZoteroItem };
export { readCollectionItems, readCollectionName, readCollections };
