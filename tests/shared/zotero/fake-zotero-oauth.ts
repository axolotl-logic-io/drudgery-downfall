import { createHmac } from "node:crypto";
import type { ServerResponse } from "node:http";
import { FAKE_CLIENT } from "./fake-zotero-client.mts";
import { bodyOf, type Exchange, STATUS, sendText } from "./fake-zotero-http.ts";
import { newToken, userNamed } from "./fake-zotero-state.ts";

const ZOTERO_CONSENT = { allow: "Accept", deny: "Deny" } as const;

const HEX = 16;

function percent(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/gu,
    (mark) => `%${mark.charCodeAt(0).toString(HEX).toUpperCase()}`,
  );
}

const AUTH_FIELD = /(?<name>[\w.~%-]+)="(?<value>[^"]*)"/gu;

function oauthParams(header: string | undefined): Map<string, string> {
  const params = new Map<string, string>();
  if (header?.startsWith("OAuth ") !== true) {
    return params;
  }
  for (const match of header.matchAll(AUTH_FIELD)) {
    const { name = "", value = "" } = match.groups ?? {};
    params.set(decodeURIComponent(name), decodeURIComponent(value));
  }
  return params;
}

function byteOrder(first: string, second: string): -1 | 0 | 1 {
  if (first < second) {
    return -1;
  }
  if (first > second) {
    return 1;
  }
  return 0;
}

function hasValidSignature(
  endpoint: string,
  params: ReadonlyMap<string, string>,
  tokenSecret: string,
): boolean {
  if (
    params.get("oauth_consumer_key") !== FAKE_CLIENT.key ||
    params.get("oauth_signature_method") !== "HMAC-SHA1" ||
    !params.has("oauth_nonce") ||
    !params.has("oauth_timestamp")
  ) {
    return false;
  }
  const normalized = [...params]
    .filter(([name]) => name !== "oauth_signature")
    .map(([name, value]) => `${percent(name)}=${percent(value)}`)
    .sort(byteOrder)
    .join("&");
  const base = ["POST", percent(endpoint), percent(normalized)].join("&");
  const expected = createHmac(
    "sha1",
    `${percent(FAKE_CLIENT.secret)}&${percent(tokenSecret)}`,
  )
    .update(base)
    .digest("base64");
  return expected === params.get("oauth_signature");
}

function sendForm(
  response: ServerResponse,
  fields: readonly (readonly [string, string])[],
): void {
  response
    .writeHead(STATUS.ok, {
      "content-type": "application/x-www-form-urlencoded",
    })
    .end(
      new URLSearchParams(
        fields.map(([name, value]) => [name, value]),
      ).toString(),
    );
}

function approvalPage(token: string): string {
  return `<!doctype html>
<html lang="en"><head><title>Fake Zotero: approve access</title></head>
<body>
<h1>Fake Zotero</h1>
<p>Drudgery's Downfall asks to read your library.</p>
<form method="post">
<input type="hidden" name="oauth_token" value="${token}">
<label>Username <input name="username"></label>
<button type="submit" name="decision" value="accept">${ZOTERO_CONSENT.allow}</button>
<button type="submit" name="decision" value="deny">${ZOTERO_CONSENT.deny}</button>
</form>
</body></html>`;
}

function requestToken({
  state,
  origin,
  request,
  response,
  url,
}: Exchange): void {
  const params = oauthParams(request.headers.authorization);
  const callback = params.get("oauth_callback");
  if (
    callback === undefined ||
    !hasValidSignature(`${origin}${url.pathname}`, params, "")
  ) {
    sendText(response, STATUS.unauthorized, "Invalid signature");
    return;
  }
  const token = newToken();
  const secret = newToken();
  state.tokens.set(token, { secret, callback, approved: undefined });
  sendForm(response, [
    ["oauth_token", token],
    ["oauth_token_secret", secret],
    ["oauth_callback_confirmed", "true"],
  ]);
}

function authorizePage({ state, response, url }: Exchange): void {
  const token = url.searchParams.get("oauth_token") ?? "";
  if (!state.tokens.has(token)) {
    sendText(response, STATUS.badRequest, "Unknown token");
    return;
  }
  const asked = ["library_access", "notes_access", "write_access"].map((name) =>
    url.searchParams.get(name),
  );
  if (asked.join() !== "1,0,0") {
    throw new Error(`The site asked for more than reading: ${url.search}`);
  }
  response
    .writeHead(STATUS.ok, { "content-type": "text/html; charset=utf-8" })
    .end(approvalPage(token));
}

async function authorizeAnswer({
  state,
  request,
  response,
}: Exchange): Promise<void> {
  const form = new URLSearchParams(await bodyOf(request));
  const token = form.get("oauth_token") ?? "";
  const pending = state.tokens.get(token);
  if (pending === undefined) {
    sendText(response, STATUS.badRequest, "Unknown token");
    return;
  }
  const back = new URL(pending.callback);
  back.searchParams.set("oauth_token", token);
  const username = form.get("username");
  if (form.get("decision") === "accept" && username) {
    const user = userNamed(state, username);
    pending.approved = { user, verifier: newToken() };
    back.searchParams.set("oauth_verifier", pending.approved.verifier);
  }
  response.writeHead(STATUS.found, { location: back.toString() }).end();
}

function accessToken({
  state,
  origin,
  request,
  response,
  url,
}: Exchange): void {
  const params = oauthParams(request.headers.authorization);
  const token = params.get("oauth_token") ?? "";
  const pending = state.tokens.get(token);
  if (
    pending?.approved === undefined ||
    params.get("oauth_verifier") !== pending.approved.verifier ||
    !hasValidSignature(`${origin}${url.pathname}`, params, pending.secret)
  ) {
    sendText(response, STATUS.unauthorized, "Invalid request");
    return;
  }
  state.tokens.delete(token);
  const apiKey = newToken();
  const { user } = pending.approved;
  state.keys.set(apiKey, user);
  sendForm(response, [
    ["oauth_token", apiKey],
    ["oauth_token_secret", apiKey],
    ["userID", user.id],
    ["username", user.username],
  ]);
}

async function oauth(exchange: Exchange): Promise<void> {
  const { request, response, url } = exchange;
  const route = `${request.method ?? ""} ${url.pathname}`;
  if (route === "POST /oauth/request") {
    requestToken(exchange);
    return;
  }
  if (route === "GET /oauth/authorize") {
    authorizePage(exchange);
    return;
  }
  if (route === "POST /oauth/authorize") {
    await authorizeAnswer(exchange);
    return;
  }
  if (route === "POST /oauth/access") {
    accessToken(exchange);
    return;
  }
  sendText(response, STATUS.notFound, "Not found");
}

export { oauth, ZOTERO_CONSENT };
