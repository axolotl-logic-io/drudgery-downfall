// The child notes that Drudgery's Downfall reads, adds and changes in a personal
// Zotero library.

import { z } from "zod";
import { readZoteroOrigins } from "@/server/infrastructure/env.ts";
import {
  allPages,
  apiJson,
  changeItem,
  itemJson,
  jsonOf,
  libraryPath,
  parsed,
  STATUS,
  send,
  writeHeaders,
  ZoteroError,
  type ZoteroKey,
} from "@/server/infrastructure/zotero/zotero-request.ts";

// A child note of a bibliographic item: its HTML as Zotero keeps it.
interface ZoteroNote {
  readonly key: string;
  readonly version: number;
  // The key of the item the note belongs to.
  readonly parentItem: string;
  readonly html: string;
  // Whether it is in Zotero's trash. A collection's notes never are.
  readonly trashed: boolean;
}

const NOTE_RESPONSE = z.object({
  key: z.string(),
  version: z.number().int(),
  data: z.object({
    itemType: z.string(),
    parentItem: z.string().optional(),
    note: z.string().default(""),
    // 1 for an item in the trash; other items lack it.
    deleted: z.union([z.number(), z.boolean()]).optional(),
  }),
});

// What Zotero answers to a write of new objects, by each object's index: a
// code of its own for each it refused, though the whole answer is a 200
// (https://www.zotero.org/support/dev/web_api/v3/write_requests).
const CREATED_RESPONSE = z.object({
  successful: z
    .record(
      z.string(),
      z.object({ key: z.string(), version: z.number().int() }),
    )
    .default({}),
  failed: z.record(z.string(), z.object({ code: z.number() })).default({}),
});

// The keys of the items deleted for good since a library version.
const DELETED_RESPONSE = z.object({ items: z.array(z.string()) });

function toNote(operation: string, object: unknown): ZoteroNote | undefined {
  const { key, version, data } = parsed(operation, NOTE_RESPONSE, object);
  if (data.itemType !== "note" || data.parentItem === undefined) {
    return undefined;
  }
  return {
    key,
    version,
    parentItem: data.parentItem,
    html: data.note,
    trashed: Boolean(data.deleted),
  };
}

// The child notes of the items directly in the collection; missing when
// the collection is gone.
async function readCollectionNotes(
  key: ZoteroKey,
  collectionKey: string,
): Promise<ZoteroNote[]> {
  const operation = "readCollectionNotes";
  const objects = await allPages(operation, key.apiKey, {
    path: `${libraryPath(key)}/collections/${encodeURIComponent(collectionKey)}/items`,
    query: { format: "json", itemType: "note" },
  });
  return objects.flatMap((object) => toNote(operation, object) ?? []);
}

// The note as it is now, in the trash or not, or undefined when it is gone
// or the key is another kind of item's.
async function readNote(
  key: ZoteroKey,
  noteKey: string,
): Promise<ZoteroNote | undefined> {
  const operation = "readNote";
  const note = await itemJson(operation, key, noteKey, { format: "json" });
  if (note === undefined) {
    return undefined;
  }
  return toNote(operation, note);
}

// The key of every item and note deleted for good from the library.
async function readDeletedItems(key: ZoteroKey): Promise<ReadonlySet<string>> {
  const operation = "readDeletedItems";
  const { body } = await apiJson(
    operation,
    key.apiKey,
    `${libraryPath(key)}/deleted`,
    { since: "0" },
  );
  return new Set(parsed(operation, DELETED_RESPONSE, body).items);
}

// Adds a child note with this HTML to the item under noteKey: the new note's
// key and version, or "exists" when something in the library, or in its
// trash, has that key already.
async function createNote(
  key: ZoteroKey,
  {
    parentItem,
    html,
    noteKey,
  }: {
    readonly parentItem: string;
    readonly html: string;
    readonly noteKey: string;
  },
): Promise<{ readonly key: string; readonly version: number } | "exists"> {
  const operation = "createNote";
  const note = {
    key: noteKey,
    // Version 0 says that nothing may have the key yet
    // (https://www.zotero.org/support/dev/web_api/v3/syncing).
    version: 0,
    itemType: "note",
    parentItem,
    note: html,
    tags: [],
    collections: [],
    relations: {},
  };
  const response = await send(
    operation,
    `${readZoteroOrigins().api}${libraryPath(key)}/items`,
    {
      method: "POST",
      headers: writeHeaders(key),
      body: JSON.stringify([note]),
    },
  );
  const { successful, failed } = parsed(
    operation,
    CREATED_RESPONSE,
    await jsonOf(operation, response),
  );
  const { "0": created } = successful;
  if (created !== undefined) {
    return created;
  }
  if (failed["0"]?.code === STATUS.preconditionFailed) {
    return "exists";
  }
  throw new ZoteroError("unavailable", { operation });
}

// Gives the note this HTML if it is still at the version it was read at:
// its new version, "changed" when someone changed it since, or "missing"
// when it is gone.
async function writeNote(
  key: ZoteroKey,
  note: { readonly key: string; readonly version: number },
  html: string,
): Promise<number | "changed" | "missing"> {
  const operation = "writeNote";
  const answer = await changeItem(operation, key, note, { note: html });
  if (typeof answer === "string") {
    return answer;
  }
  return parsed(
    operation,
    z.coerce.number().int(),
    answer.headers.get("Last-Modified-Version") ?? undefined,
  );
}

export type { ZoteroNote };
export {
  createNote,
  readCollectionNotes,
  readDeletedItems,
  readNote,
  writeNote,
};
