import { createServer, type Server } from "node:http";
import {
  listenForTests,
  testRequestPath,
} from "#scripts/test-env/test-http.mts";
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
