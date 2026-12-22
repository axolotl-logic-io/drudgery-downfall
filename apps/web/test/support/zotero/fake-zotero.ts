// A fake of zotero.org and api.zotero.org for the tests: one long-lived
// HTTP server per test run that answers the OAuth 1.0a flow
// (fake-zotero-oauth.ts) and the Web API v3 calls Drudgery's Downfall makes
// (fake-zotero-library.ts), the way Zotero documents them. The calls are in
// src/server/infrastructure/zotero/.
//
// Tests set up and steer it through /_fake/ (fake-zotero-kit.ts). Each test
// makes its own Zotero users, so tests running at once never share data.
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

async function controlRequest({
  state,
  request,
  response,
  url,
}: Exchange): Promise<void> {
  const text = await bodyOf(request);
  let body: unknown = {};
  if (text !== "") {
    body = JSON.parse(text);
  }
  sendJson(response, (await control(state, url.pathname, body)) ?? null);
}

function answer(exchange: Exchange): Promise<void> {
  const { pathname } = exchange.url;
  if (pathname.startsWith("/_fake/")) {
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
