import { z } from "zod";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";
import { entryFromBib } from "@/server/features/zotero/api/works-cited.ts";
import {
  LibraryReading,
  parsed,
  type ZoteroKey,
} from "@/server/features/zotero/api/zotero-request.ts";
import { plainText } from "@/shared/features/zotero/entry-text.ts";

const STYLE = "modern-language-association";
const NOT_WORKS: ReadonlySet<string> = new Set([
  "attachment",
  "annotation",
  "note",
]);

interface ZoteroCollection {
  readonly key: string;
  readonly name: string;
  readonly parent: string | undefined;
  readonly count: number | undefined;
}

interface ZoteroItem {
  readonly key: string;
  readonly entry: WorksCitedEntry;
  readonly defaultCitationText: string | null;
  readonly href: string | undefined;
}

interface CollectionWithItems {
  readonly name: string;
  readonly items: readonly ZoteroItem[] | undefined;
  readonly itemsVersion: string | null;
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

async function readCollections(key: ZoteroKey): Promise<ZoteroCollection[]> {
  const operation = "readCollections";
  const reading = new LibraryReading(key);
  const { objects } = await reading.readAll(operation, "/collections");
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

async function readCollectionWithItems(
  key: ZoteroKey,
  collectionKey: string,
  earlier: string | null,
): Promise<CollectionWithItems> {
  const operation = "readCollectionWithItems";
  const path = `/collections/${encodeURIComponent(collectionKey)}`;
  const reading = new LibraryReading(key);
  const { body } = await reading.read(operation, path);
  const { name } = parsed(operation, COLLECTION_RESPONSE, body).data;
  const [style, readVersion] = earlier?.split(" ") ?? [];
  const since = style === STYLE ? readVersion : undefined;
  const { objects, version } = await reading.readAll(
    operation,
    `${path}/items/top`,
    { format: "json", include: "bib,citation,data", style: STYLE },
    since,
  );
  if (version === since) {
    return { name, items: undefined, itemsVersion: earlier };
  }
  const items = objects.flatMap((object) => toItem(operation, object) ?? []);
  const isComplete = items.every(
    ({ entry, defaultCitationText }) =>
      entry.length > 0 && defaultCitationText !== null,
  );
  return {
    name,
    items,
    itemsVersion: isComplete ? `${STYLE} ${version}` : null,
  };
}

export type { ZoteroCollection, ZoteroItem };
export { readCollections, readCollectionWithItems };
