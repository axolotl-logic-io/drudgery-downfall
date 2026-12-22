// The writes the fake Zotero (fake-zotero.ts) accepts in a library: new
// child notes, and changed tags and notes. Each checks the version the
// client sends the way Zotero documents it.
import { z } from "zod";
import {
  bodyOf,
  type Exchange,
  STATUS,
  sendJson,
  sendText,
} from "./fake-zotero-http.ts";
import {
  addItem,
  editItem,
  type FakeItem,
  type FakeUser,
  newKey,
} from "./fake-zotero-state.ts";

const TAGS_BODY = z.object({
  tags: z.array(z.object({ tag: z.string(), type: z.number().optional() })),
});
const NOTE_BODY = z.object({ note: z.string() });
const OBJECT_KEY = /^[2-9A-NP-Z]{8}$/u;
const NEW_NOTES_BODY = z.array(
  z.object({
    key: z.string().regex(OBJECT_KEY).exactOptional(),
    version: z.number().optional(),
    itemType: z.literal("note"),
    parentItem: z.string(),
    note: z.string(),
  }),
);

// Makes the edit a test set up to happen in Zotero just before this write.
function interfere(user: FakeUser, item: FakeItem): void {
  const interference = user.interference.get(item.key);
  if (interference === undefined) {
    return;
  }
  editItem(item, interference.edit);
  interference.times -= 1;
  if (interference.times <= 0) {
    user.interference.delete(item.key);
  }
}

function countWrite(user: FakeUser): void {
  if (user.writesBeforeFailure !== undefined) {
    user.writesBeforeFailure -= 1;
  }
}

function recordNote(user: FakeUser, item: FakeItem): void {
  user.noteWrites.push({
    noteKey: item.key,
    parentItem: item.parentItem ?? "",
    note: item.note,
  });
}

// PATCH /users/USER_ID/items/ITEM_KEY: 412 when the item changed since the
// version the client read, else a note gets the HTML sent and any other
// item exactly the tags sent.
async function changeItem(
  { request, response }: Exchange,
  user: FakeUser,
  item: FakeItem,
): Promise<void> {
  interfere(user, item);
  if (request.headers["if-unmodified-since-version"] !== String(item.version)) {
    sendText(response, STATUS.preconditionFailed, "Item changed");
    return;
  }
  const sent: unknown = JSON.parse(await bodyOf(request));
  if (item.parentItem === undefined) {
    const { tags } = TAGS_BODY.parse(sent);
    editItem(item, { tags });
    user.patches.push({ itemKey: item.key, tags: tags.map(({ tag }) => tag) });
  } else {
    editItem(item, NOTE_BODY.parse(sent));
    recordNote(user, item);
  }
  countWrite(user);
  response
    .writeHead(STATUS.noContent, {
      "Last-Modified-Version": String(item.version),
    })
    .end();
}

// Why Zotero would not make the note, or undefined when it does. A key the
// client chose needs version 0, which says that nothing has the key yet.
function refusal(
  user: FakeUser,
  { key, version, parentItem }: z.infer<typeof NEW_NOTES_BODY>[number],
): { readonly code: number; readonly message: string } | undefined {
  if (key !== undefined && version === undefined) {
    return { code: STATUS.preconditionRequired, message: "No version" };
  }
  if (key !== undefined && user.items.has(key)) {
    return { code: STATUS.preconditionFailed, message: "Item changed" };
  }
  if (!user.items.has(parentItem)) {
    return { code: STATUS.badRequest, message: "No parent" };
  }
  return undefined;
}

// POST /users/USER_ID/items: new child notes. Zotero answers 200 for the
// whole request and tells what became of each object by its index.
async function createNotes(
  { request, response }: Exchange,
  user: FakeUser,
): Promise<void> {
  const sent: unknown = JSON.parse(await bodyOf(request));
  const successful: Record<string, unknown> = {};
  const failed: Record<string, unknown> = {};
  for (const [index, seed] of NEW_NOTES_BODY.parse(sent).entries()) {
    const refused = refusal(user, seed);
    if (refused === undefined) {
      const { key = newKey(), itemType, parentItem, note } = seed;
      const item = addItem(user, { key, itemType, parentItem, note });
      recordNote(user, item);
      successful[String(index)] = { key: item.key, version: item.version };
    } else {
      failed[String(index)] = { key: seed.key, ...refused };
    }
  }
  countWrite(user);
  sendJson(response, { successful, success: {}, unchanged: {}, failed });
}

export { changeItem, createNotes };
