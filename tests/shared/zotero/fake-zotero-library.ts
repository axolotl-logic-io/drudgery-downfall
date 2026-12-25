// The Web API of api.zotero.org in the fake Zotero (fake-zotero.ts): keys,
// and the collections and items of the key's own library. It only reads.
import {
  type Exchange,
  STATUS,
  sendJson,
  sendText,
} from "./fake-zotero-http.ts";
import type {
  FakeCollection,
  FakeItem,
  FakeUser,
} from "./fake-zotero-state.ts";

const DEFAULT_PAGE = 25;
const MAX_PAGE = 100;
const USER_PATH = /^\/users\/(?<userId>\d+)\/collections(?<rest>\/.*)?$/u;

function itemJson(
  { origin, url }: Exchange,
  user: FakeUser,
  [key, item]: readonly [key: string, item: FakeItem],
): unknown {
  const include = url.searchParams.get("include")?.split(",") ?? [];
  let citation: string | undefined;
  if (include.includes("citation")) {
    citation = `<span class="csl-citation">${item.citation}</span>`;
  }
  return {
    key,
    library: { type: "user", id: Number(user.id) },
    links: {
      alternate: {
        href: `${origin}/${user.username}/items/${key}`,
        type: "text/html",
      },
    },
    bib: `<div class="csl-bib-body"><div class="csl-entry">${item.bib}</div></div>`,
    citation,
    data: {
      key,
      itemType: item.itemType,
      tags: item.tags.map((tag) => ({ tag })),
      collections: item.collections,
    },
  };
}

function itemsIn(
  { items }: FakeUser,
  collectionKey: string,
): [string, FakeItem][] {
  return [...items].filter(([, item]) =>
    item.collections.includes(collectionKey),
  );
}

function collectionJson(
  user: FakeUser,
  [key, { name, parent }]: readonly [string, FakeCollection],
): unknown {
  return {
    key,
    meta: { numItems: itemsIn(user, key).length },
    data: { key, name, parentCollection: parent ?? false },
  };
}

function sendPage(
  { request, response, url }: Exchange,
  { version }: FakeUser,
  objects: readonly unknown[],
): void {
  const since = request.headers["if-modified-since-version"];
  if (since !== undefined && Number(since) >= version) {
    response
      .writeHead(STATUS.notModified, { "Last-Modified-Version": version })
      .end();
    return;
  }
  const limit = Math.min(
    Number(url.searchParams.get("limit") ?? DEFAULT_PAGE),
    MAX_PAGE,
  );
  const start = Number(url.searchParams.get("start") ?? 0);
  sendJson(response, objects.slice(start, start + limit), {
    "Last-Modified-Version": String(version),
    "Total-Results": String(objects.length),
  });
}

// Answers once the test releases the user's request, if it holds one.
async function passGate({ gate }: FakeUser): Promise<void> {
  if (gate !== undefined && gate.passing > 0) {
    gate.passing -= 1;
  } else if (gate?.isTaken === false) {
    gate.isTaken = true;
    gate.reached.resolve();
    await gate.opened.promise;
  }
}

// GET /users/USER_ID/collections, one of them, or the items in it.
async function collections(
  exchange: Exchange,
  user: FakeUser,
  [collectionKey, ...items]: readonly string[],
): Promise<void> {
  if (collectionKey === undefined) {
    sendPage(
      exchange,
      user,
      [...user.collections].map((each) => collectionJson(user, each)),
    );
    return;
  }
  const collection = user.collections.get(collectionKey);
  if (collection === undefined) {
    sendText(exchange.response, STATUS.notFound, "Not found");
    return;
  }
  if (items.length === 0) {
    sendJson(
      exchange.response,
      collectionJson(user, [collectionKey, collection]),
    );
    return;
  }
  await passGate(user);
  sendPage(
    exchange,
    user,
    itemsIn(user, collectionKey).map((item) => itemJson(exchange, user, item)),
  );
}

// The user whose library the request's key reads.
function keyHolder({ state, request }: Exchange): FakeUser | undefined {
  if (request.headers["zotero-api-version"] !== "3") {
    return undefined;
  }
  return state.keys.get(String(request.headers["zotero-api-key"]));
}

// The Web API endpoints on api.zotero.org.
async function api(exchange: Exchange): Promise<void> {
  const { state, request, response, url } = exchange;
  const user = keyHolder(exchange);
  if (user === undefined) {
    sendText(response, STATUS.forbidden, "Forbidden");
    return;
  }
  if (url.pathname === "/keys/current" && request.method === "DELETE") {
    if (user.isKeepingKeys) {
      sendText(response, STATUS.unavailable, "Service unavailable");
      return;
    }
    state.keys.delete(String(request.headers["zotero-api-key"]));
    response.writeHead(STATUS.noContent).end();
    return;
  }
  if (request.method !== "GET") {
    throw new Error(`A write to Zotero: ${request.method} ${url.pathname}`);
  }
  if (url.pathname === "/keys/current") {
    // Zotero names the field userID.
    sendJson(response, {
      ...Object.fromEntries([["userID", Number(user.id)]]),
      username: user.username,
      access: user.access,
    });
    return;
  }
  const { userId, rest = "" } = USER_PATH.exec(url.pathname)?.groups ?? {};
  if (userId !== user.id) {
    sendText(response, STATUS.forbidden, "Forbidden");
    return;
  }
  if (user.isFailing) {
    sendText(response, STATUS.unavailable, "Service unavailable");
    return;
  }
  await collections(
    exchange,
    user,
    rest.split("/").filter((part) => part !== ""),
  );
}

export { api };
