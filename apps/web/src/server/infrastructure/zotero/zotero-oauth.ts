// Connecting a Zotero account: the OAuth 1.0a flow
// (https://www.zotero.org/support/dev/web_api/v3/oauth) with its signatures,
// and the API key it gives.

import { z } from "zod";
import { SITE_COPY } from "@/copy/shared/site.ts";
import type { Clock } from "@/domain/shared/clock.ts";
import { hexadecimal } from "@/server/infrastructure/crypto/hexadecimal.ts";
import { hmacSha1 } from "@/server/infrastructure/crypto/hmac.ts";
import {
  readZoteroClientIfSet,
  readZoteroOrigins,
} from "@/server/infrastructure/env.ts";
import {
  apiHeaders,
  apiJson,
  parsed,
  send,
  ZoteroError,
} from "@/server/infrastructure/zotero/zotero-request.ts";
import { systemNow } from "@/shared/clock.ts";

// What RFC 3986 reserves beyond encodeURIComponent's escapes.
const UNRESERVED_EXTRA = /[!'()*]/gu;
// How many random bytes make an OAuth nonce.
const NONCE_BYTES = 16;
const HEX = 16;
const MS_PER_SECOND = 1000;

interface ZoteroAccess {
  readonly zoteroUserId: string;
  readonly username: string;
  // Whether the key may change the library.
  readonly write: boolean;
}

const TOKEN_RESPONSE = z.object({
  oauthToken: z.string().min(1),
  oauthTokenSecret: z.string().min(1),
});

// Zotero names the user's id userID, which readAccess reads by
// destructuring.
const USER_ID = z.union([z.number().int(), z.string().min(1)]);
const KEY_RESPONSE = z.looseObject({
  username: z.string(),
  access: z
    .object({
      user: z.object({ write: z.boolean().optional() }).optional(),
    })
    .optional(),
});

function percent(value: string): string {
  return encodeURIComponent(value).replace(
    UNRESERVED_EXTRA,
    (mark: string): string =>
      `%${mark.charCodeAt(0).toString(HEX).toUpperCase()}`,
  );
}

function client(operation: string): {
  readonly key: string;
  readonly secret: string;
} {
  const registered = readZoteroClientIfSet();
  if (registered === undefined) {
    throw new ZoteroError("unavailable", { operation });
  }
  return registered;
}

function nonce(): string {
  return hexadecimal(crypto.getRandomValues(new Uint8Array(NONCE_BYTES)));
}

function base64(bytes: ArrayBuffer): string {
  return btoa(String.fromCodePoint(...new Uint8Array(bytes)));
}

// OAuth's order for encoded parameters: by name, then by value, comparing
// their characters' codes, which for encoded text are its bytes.
function byteOrder(
  [firstName, firstValue]: readonly [string, string],
  [secondName, secondValue]: readonly [string, string],
): -1 | 0 | 1 {
  const first = `${firstName}\u0000${firstValue}`;
  const second = `${secondName}\u0000${secondValue}`;
  if (first < second) {
    return -1;
  }
  if (first > second) {
    return 1;
  }
  return 0;
}

// The Authorization header that signs an OAuth 1.0a POST to url with
// HMAC-SHA1, carrying params and the token secret's half of the key.
async function signedHeader(
  url: string,
  params: readonly (readonly [string, string])[],
  tokenSecret: string,
  { operation, now }: { readonly operation: string; readonly now: Date },
): Promise<string> {
  const { key, secret } = client(operation);
  const all: (readonly [string, string])[] = [
    ...params,
    ["oauth_consumer_key", key],
    ["oauth_nonce", nonce()],
    ["oauth_signature_method", "HMAC-SHA1"],
    ["oauth_timestamp", String(Math.floor(now.getTime() / MS_PER_SECOND))],
    ["oauth_version", "1.0"],
  ];
  const normalized = all
    .map(([name, value]): [string, string] => [percent(name), percent(value)])
    .sort(byteOrder)
    .map(([name, value]) => `${name}=${value}`)
    .join("&");
  const base = ["POST", percent(url), percent(normalized)].join("&");
  const signature = base64(
    await hmacSha1(`${percent(secret)}&${percent(tokenSecret)}`, base),
  );
  const signed: (readonly [string, string])[] = [
    ...all,
    ["oauth_signature", signature],
  ];
  const fields = signed.map(
    ([name, value]) => `${percent(name)}="${percent(value)}"`,
  );
  return `OAuth ${fields.join(", ")}`;
}

async function tokenRequest(
  { operation, path }: { readonly operation: string; readonly path: string },
  params: readonly (readonly [string, string])[],
  tokenSecret: string,
  clock: Clock,
): Promise<URLSearchParams> {
  const url = `${readZoteroOrigins().oauth}${path}`;
  const headers = new Headers();
  headers.set(
    "Authorization",
    await signedHeader(url, params, tokenSecret, { operation, now: clock() }),
  );
  const response = await send(operation, url, { method: "POST", headers });
  return new URLSearchParams(await response.text());
}

function tokensOf(
  operation: string,
  body: URLSearchParams,
): z.infer<typeof TOKEN_RESPONSE> {
  return parsed(operation, TOKEN_RESPONSE, {
    oauthToken: body.get("oauth_token"),
    oauthTokenSecret: body.get("oauth_token_secret"),
  });
}

// Starts connecting an account: a temporary token and its secret, and the
// Zotero page where the user approves access to their personal library,
// with permission to change it when write is true. Zotero sends the user
// back to callback.
async function startAuthorization(
  {
    callback,
    write,
  }: {
    readonly callback: string;
    readonly write: boolean;
  },
  clock: Clock = systemNow,
): Promise<{
  readonly token: string;
  readonly secret: string;
  readonly authorizeUrl: string;
}> {
  const operation = "startAuthorization";
  const tokens = tokensOf(
    operation,
    await tokenRequest(
      { operation, path: "/oauth/request" },
      [["oauth_callback", callback]],
      "",
      clock,
    ),
  );
  const authorize = new URL(`${readZoteroOrigins().oauth}/oauth/authorize`);
  authorize.searchParams.set("oauth_token", tokens.oauthToken);
  authorize.searchParams.set("name", SITE_COPY.name);
  authorize.searchParams.set("library_access", "1");
  authorize.searchParams.set("notes_access", "1");
  authorize.searchParams.set("write_access", String(Number(write)));
  authorize.searchParams.set("all_groups", "none");
  return {
    token: tokens.oauthToken,
    secret: tokens.oauthTokenSecret,
    authorizeUrl: authorize.toString(),
  };
}

// The API key Zotero issues once the user approved the temporary token.
async function finishAuthorization(
  {
    token,
    secret,
    verifier,
  }: {
    readonly token: string;
    readonly secret: string;
    readonly verifier: string | undefined;
  },
  clock: Clock = systemNow,
): Promise<string> {
  const operation = "finishAuthorization";
  const params: (readonly [string, string])[] = [["oauth_token", token]];
  if (verifier !== undefined) {
    params.push(["oauth_verifier", verifier]);
  }
  const tokens = tokensOf(
    operation,
    await tokenRequest(
      { operation, path: "/oauth/access" },
      params,
      secret,
      clock,
    ),
  );
  // Zotero's key is the token secret.
  return tokens.oauthTokenSecret;
}

// Whom the key belongs to and whether it may change their library.
async function readAccess(apiKey: string): Promise<ZoteroAccess> {
  const operation = "readAccess";
  const { body } = await apiJson(operation, apiKey, "/keys/current");
  const key = parsed(operation, KEY_RESPONSE, body);
  const { userID: userId } = key;
  return {
    zoteroUserId: String(parsed(operation, USER_ID, userId)),
    username: key.username,
    write: key.access?.user?.write === true,
  };
}

// Deletes the key at Zotero, as disconnecting does. A key Zotero no longer
// has, or a Zotero that doesn't answer, leaves nothing more to do.
async function deleteKey(apiKey: string): Promise<void> {
  try {
    await send("deleteKey", `${readZoteroOrigins().api}/keys/current`, {
      method: "DELETE",
      headers: apiHeaders(apiKey),
    });
  } catch (error) {
    if (!(error instanceof ZoteroError)) {
      throw error;
    }
  }
}

export type { ZoteroAccess };
export { deleteKey, finishAuthorization, readAccess, startAuthorization };
