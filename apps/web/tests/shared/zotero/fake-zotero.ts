// A fake of zotero.org and api.zotero.org for the tests: one long-lived
// HTTP server per test run that answers the OAuth 1.0a flow
// (fake-zotero-oauth.ts) and the Web API v3 calls Drudgery's Downfall makes
// (fake-zotero-library.ts), the way Zotero documents them. The calls are in
// src/server/features/zotero/api/. It refuses to change a library, and to
// ask a user for more than reading it.
//
// Tests set up and steer it through /_fake/ (fake-zotero-test-kit.ts). Each
// test names its own Zotero users, so tests running at once never share data.
import { createServer, type Server } from "node:http";
import {
  listenForTests,
  testRequestPath,
} from "../../../scripts/test-env/test-http.mts";
import { control } from "./fake-zotero-controls.ts";
import {
  bodyOf,
  type Exchange,
  STATUS,
  sendJson,
  sendText,
} from "./fake-zotero-http.ts";
import { api } from "./fake-zotero-library.ts";
import { oauth } from "./fake-zotero-oauth.ts";
import { fakeState } from "./fake-zotero-state.ts";

// Where tests steer the fake: this path, then the user's name in Zotero.
const CONTROLS = "/_fake/";

async function controlRequest({
  state,
  request,
  response,
  url,
}: Exchange): Promise<void> {
  const body: unknown = JSON.parse(await bodyOf(request));
  const username = decodeURIComponent(url.pathname.slice(CONTROLS.length));
  sendJson(response, await control(state, username, body));
}

function answer(exchange: Exchange): Promise<void> {
  const { pathname } = exchange.url;
  if (pathname.startsWith(CONTROLS)) {
    return controlRequest(exchange);
  }
  if (pathname.startsWith("/oauth/")) {
    return oauth(exchange);
  }
  return api(exchange);
}

// Starts the fake on a free local port. Its origin serves both zotero.org's
// OAuth pages and api.zotero.org's Web API.
async function startFakeZotero(): Promise<{
  readonly origin: string;
  readonly server: Server;
}> {
  const state = fakeState();
  const { prefix, route } = testRequestPath();
  let origin = "";
  const server = createServer((request, response) => {
    const url = route(request, origin);
    if (url === undefined) {
      response.writeHead(STATUS.notFound).end();
      return;
    }
    answer({
      state,
      origin: `${origin}${prefix}`,
      request,
      response,
      url,
    }).catch((error: unknown) => {
      if (!response.headersSent) {
        sendText(response, STATUS.serverError, String(error));
      }
    });
  });
  origin = await listenForTests(server);
  return { origin: `${origin}${prefix}`, server };
}

export { startFakeZotero };
