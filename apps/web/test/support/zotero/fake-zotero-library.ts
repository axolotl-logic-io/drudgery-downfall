// The Web API of api.zotero.org in the fake Zotero (fake-zotero.ts): keys,
// and the collections and items of the key's own library.
import {
  type Exchange,
  STATUS,
  sendJson,
  sendText,
} from "./fake-zotero-http.ts";
import {
  type FakeCollection,
  type FakeItem,
  type FakeKey,
  type FakeUser,
  userOf,
  wake,
} from "./fake-zotero-state.ts";
import { changeItem, createNotes } from "./fake-zotero-writes.ts";

const DEFAULT_PAGE = 25;
const MAX_PAGE = 100;
const USER_PATH = /^\/users\/(?<userId>\d+)(?<rest>\/.*)$/u;

function itemJson(
  { origin, url }: Exchange,
  user: FakeUser,
  item: FakeItem,
): unknown {
  const include = url.searchParams.get("include")?.split(",") ?? [];
  let citation: string | undefined;
  if (include.includes("citation")) {
    citation = `<span class="csl-citation">${item.citation}</span>`;
  }
  return {
    key: item.key,
    version: item.version,
    library: { type: "user", id: Number(user.id) },
    links: {
      alternate: {
        href: `${origin}/${user.username}/items/${item.key}`,
        type: "text/html",
      },
    },
    bib: `<div class="csl-bib-body"><div class="csl-entry">${item.bib}</div></div>`,
    citation,
    data: dataOf(item),
  };
}

// An item's data as Zotero gives it: a note's parent and HTML, or a
// bibliographic item's fields. Only an item in the trash has deleted.
function dataOf(item: FakeItem): unknown {
  const { key, version, itemType, tags, collections } = item;
  let deleted: number | undefined;
  if (item.trashed) {
    deleted = 1;
  }
  const data = { key, version, itemType, tags, collections, deleted };
  if (item.parentItem !== undefined) {
    return { ...data, parentItem: item.parentItem, note: item.note };
  }
  return { ...data, title: item.title };
}

// The items directly in the collection, without their child notes. Lists
// leave out what is in the trash.
function topItems(user: FakeUser, collectionKey: string): FakeItem[] {
  return [...user.items.values()].filter(
    ({ collections, trashed }) =>
      collections.includes(collectionKey) && !trashed,
  );
}

function collectionJson(user: FakeUser, collection: FakeCollection): unknown {
  let parentCollection: string | false = false;
  if (collection.parent !== undefined) {
    parentCollection = collection.parent;
  }
  return {
    key: collection.key,
    version: 1,
    meta: { numItems: topItems(user, collection.key).length },
    data: { key: collection.key, name: collection.name, parentCollection },
  };
}

function sendPage(
  { response, url }: Exchange,
  objects: readonly unknown[],
): void {
  const limit = Math.min(
    Number(url.searchParams.get("limit") ?? DEFAULT_PAGE),
    MAX_PAGE,
  );
  const start = Number(url.searchParams.get("start") ?? 0);
  sendJson(response, objects.slice(start, start + limit), {
    "Total-Results": String(objects.length),
  });
}

function liveKey({
  state,
  request,
}: Exchange): { readonly apiKey: string; readonly key: FakeKey } | undefined {
  const apiKey = request.headers["zotero-api-key"];
  if (
    typeof apiKey !== "string" ||
    request.headers["zotero-api-version"] !== "3"
  ) {
    return undefined;
  }
  const key = state.keys.get(apiKey);
  if (key === undefined || key.revoked) {
    return undefined;
  }
  return { apiKey, key };
}

// The items in the collection and their child notes, of the itemType the
// request asks for when it asks.
function collectionItems(
  { url }: Exchange,
  user: FakeUser,
  collectionKey: string,
): FakeItem[] {
  const top = topItems(user, collectionKey);
  const parents = new Set(top.map(({ key }) => key));
  const children = [...user.items.values()].filter(
    ({ parentItem, trashed }) =>
      parentItem !== undefined && parents.has(parentItem) && !trashed,
  );
  const itemType = url.searchParams.get("itemType");
  return [...top, ...children].filter(
    (item) => itemType === null || item.itemType === itemType,
  );
}

// Requests for the user's collection items wait here while they are held.
async function heldItems({ state }: Exchange, user: FakeUser): Promise<void> {
  if (!user.hold) {
    return;
  }
  await new Promise<void>((resolve) => {
    state.held.set(user.id, [...(state.held.get(user.id) ?? []), resolve]);
    wake(state.holdWaiters, user.id);
  });
}

function itemPage(
  exchange: Exchange,
  user: FakeUser,
  items: readonly FakeItem[],
): void {
  sendPage(
    exchange,
    items.map((item) => itemJson(exchange, user, item)),
  );
}

// GET /users/USER_ID/collections, a collection, or its items.
async function readCollections(
  exchange: Exchange,
  user: FakeUser,
  [collectionKey, sub, top]: readonly string[],
): Promise<void> {
  if (collectionKey === undefined) {
    sendPage(
      exchange,
      [...user.collections.values()].map((each) => collectionJson(user, each)),
    );
    return;
  }
  const collection = user.collections.get(collectionKey);
  if (collection === undefined) {
    sendText(exchange.response, STATUS.notFound, "Not found");
    return;
  }
  if (sub === undefined) {
    sendJson(exchange.response, collectionJson(user, collection));
    return;
  }
  if (top === "top") {
    await heldItems(exchange, user);
    itemPage(exchange, user, topItems(user, collectionKey));
    return;
  }
  itemPage(exchange, user, collectionItems(exchange, user, collectionKey));
}

// The requests under /users/USER_ID, for the key's own library.
async function library(
  exchange: Exchange,
  { user, key }: { readonly user: FakeUser; readonly key: FakeKey },
  [kind, ...rest]: readonly string[],
): Promise<void> {
  const { request, response } = exchange;
  if (request.method !== "GET" && !key.write) {
    sendText(response, STATUS.forbidden, "Write access denied");
    return;
  }
  if (kind === "collections") {
    await readCollections(exchange, user, rest);
    return;
  }
  if (kind === "deleted") {
    // What was deleted for good. Items in the trash are not listed.
    sendJson(response, {
      collections: [],
      items: [...user.deleted],
      searches: [],
      tags: [],
    });
    return;
  }
  const [itemKey] = rest;
  if (itemKey === undefined && request.method === "POST") {
    await createNotes(exchange, user);
    return;
  }
  const item = user.items.get(itemKey ?? "");
  if (kind !== "items" || item === undefined) {
    sendText(response, STATUS.notFound, "Not found");
    return;
  }
  if (request.method === "PATCH") {
    await changeItem(exchange, user, item);
    return;
  }
  sendJson(response, itemJson(exchange, user, item));
}

// The Web API endpoints on api.zotero.org.
async function api(exchange: Exchange): Promise<void> {
  const { state, request, response, url } = exchange;
  const live = liveKey(exchange);
  if (live === undefined) {
    sendText(response, STATUS.forbidden, "Forbidden");
    return;
  }
  const { apiKey, key } = live;
  if (url.pathname === "/keys/current" && request.method === "DELETE") {
    key.revoked = true;
    response.writeHead(STATUS.noContent).end();
    return;
  }
  if (url.pathname === "/keys/current") {
    // Zotero names the field userID.
    sendJson(response, {
      ...Object.fromEntries([["userID", Number(key.userId)]]),
      key: apiKey,
      username: userOf(state, key.userId).username,
      access: {
        user: { library: true, files: false, notes: true, write: key.write },
      },
    });
    return;
  }
  const { userId = "", rest = "" } = USER_PATH.exec(url.pathname)?.groups ?? {};
  if (userId !== key.userId) {
    sendText(response, STATUS.forbidden, "Forbidden");
    return;
  }
  const user = userOf(state, userId);
  if (user.writesBeforeFailure !== undefined && user.writesBeforeFailure <= 0) {
    sendText(response, user.failStatus, "Service unavailable");
    return;
  }
  await library(
    exchange,
    { user, key },
    rest.split("/").filter((part) => part !== ""),
  );
}

export { api };
