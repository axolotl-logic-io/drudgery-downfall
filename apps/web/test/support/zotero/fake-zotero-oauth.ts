// The OAuth 1.0a pages and endpoints of zotero.org in the fake Zotero
// (fake-zotero.ts). They check each signature with their own HMAC-SHA1, so
// a signing mistake fails the flow here as it would at Zotero.
import { createHmac } from "node:crypto";
import type { ServerResponse } from "node:http";
import { FAKE_CLIENT } from "./fake-zotero-client.ts";
import { bodyOf, type Exchange, STATUS, sendText } from "./fake-zotero-http.ts";
import { newToken, userOf } from "./fake-zotero-state.ts";

const ZOTERO_CONSENT = { allow: "Accept", deny: "Deny" } as const;

const HEX = 16;

function percent(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/gu,
    (mark) => `%${mark.charCodeAt(0).toString(HEX).toUpperCase()}`,
  );
}

const AUTH_FIELD = /(?<name>[\w.~%-]+)="(?<value>[^"]*)"/gu;

// The OAuth parameters of an Authorization header.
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

// RFC 5849's order for encoded parameters: by name, then value, by code.
function byteOrder(first: string, second: string): -1 | 0 | 1 {
  if (first < second) {
    return -1;
  }
  if (first > second) {
    return 1;
  }
  return 0;
}

// Whether the request carries a valid HMAC-SHA1 signature from the client
// with the token secret, computed as RFC 5849 section 3.4 says.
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

function approvalPage(token: string, canWrite: boolean): string {
  let asks = "read your library";
  if (canWrite) {
    asks = "read and change your library";
  }
  return `<!doctype html>
<html lang="en"><head><title>Fake Zotero: approve access</title></head>
<body>
<h1>Fake Zotero</h1>
<p>Drudgery's Downfall asks to ${asks}.</p>
<form method="post">
<input type="hidden" name="oauth_token" value="${token}">
<label>Username <input name="username"></label>
<button type="submit" name="decision" value="accept">${ZOTERO_CONSENT.allow}</button>
<button type="submit" name="decision" value="deny">${ZOTERO_CONSENT.deny}</button>
</form>
</body></html>`;
}

// POST /oauth/request: a temporary token for the client.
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
  state.tokens.set(token, {
    secret,
    callback,
    write: false,
    approved: undefined,
  });
  sendForm(response, [
    ["oauth_token", token],
    ["oauth_token_secret", secret],
    ["oauth_callback_confirmed", "true"],
  ]);
}

// GET /oauth/authorize: the page where the user accepts or denies.
function authorizePage({ state, response, url }: Exchange): void {
  const token = url.searchParams.get("oauth_token") ?? "";
  const pending = state.tokens.get(token);
  if (pending === undefined) {
    sendText(response, STATUS.badRequest, "Unknown token");
    return;
  }
  pending.write = url.searchParams.get("write_access") === "1";
  response
    .writeHead(STATUS.ok, { "content-type": "text/html; charset=utf-8" })
    .end(approvalPage(token, pending.write));
}

// POST /oauth/authorize: the user's answer, sent back to the callback with
// a verifier when they accepted.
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
  const user = [...state.users.values()].find(
    ({ username }) => username === form.get("username"),
  );
  if (form.get("decision") === "accept" && user !== undefined) {
    pending.approved = { userId: user.id, verifier: newToken() };
    back.searchParams.set("oauth_verifier", pending.approved.verifier);
  }
  response.writeHead(STATUS.found, { location: back.toString() }).end();
}

// POST /oauth/access: the API key for an approved token, which Zotero
// gives as the token secret.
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
  const { userId } = pending.approved;
  state.keys.set(apiKey, { userId, write: pending.write, revoked: false });
  sendForm(response, [
    ["oauth_token", apiKey],
    ["oauth_token_secret", apiKey],
    ["userID", userId],
    ["username", userOf(state, userId).username],
  ]);
}

// The OAuth endpoints on zotero.org.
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
