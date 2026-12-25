// Connecting a Zotero account: the OAuth 1.0a flow
// (https://www.zotero.org/support/dev/web_api/v3/oauth) with its signatures,
// and the API key it gives.

import { z } from "zod";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import {
  apiHeaders,
  jsonOf,
  parsed,
  send,
  textOf,
} from "@/server/features/zotero/api/zotero-request.ts";
import { hmac, randomText } from "@/server/shared/crypto.ts";
import {
  readZoteroClientIfSet,
  readZoteroOrigins,
} from "@/server/shared/env.ts";
import { systemNow } from "@/util/shared/clock.ts";

// What RFC 3986 reserves beyond encodeURIComponent's escapes.
const UNRESERVED_EXTRA = /[!'()*]/gu;
// How many random bytes make an OAuth nonce.
const NONCE_BYTES = 16;
const HEX = 16;

interface ZoteroAccess {
  readonly zoteroUserId: string;
  readonly username: string;
}

const TOKEN_RESPONSE = z.object({
  oauthToken: z.string().min(1),
  oauthTokenSecret: z.string().min(1),
});

const KEY_RESPONSE = z.object({
  // biome-ignore lint/style/useNamingConvention: Zotero names the user's id userID.
  userID: z.union([z.number().int(), z.string().min(1)]),
  username: z.string(),
  // What the user let the key do in their personal library. An answer without
  // this part gives no access.
  access: z
    .object({ user: z.object({ library: z.literal(true) }) })
    .optional()
    .catch(undefined),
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
  return randomText(NONCE_BYTES, "hex");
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
function signedHeader(
  url: string,
  params: readonly (readonly [string, string])[],
  tokenSecret: string,
  { operation, now }: { readonly operation: string; readonly now: Date },
): string {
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
  const signature = hmac(
    "sha1",
    `${percent(secret)}&${percent(tokenSecret)}`,
    base,
  ).toString("base64");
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
): Promise<URLSearchParams> {
  const url = `${readZoteroOrigins().oauth}${path}`;
  const headers = new Headers();
  headers.set(
    "Authorization",
    signedHeader(url, params, tokenSecret, {
      operation,
      now: systemNow(),
    }),
  );
  const response = await send(operation, url, { method: "POST", headers });
  return new URLSearchParams(await textOf(operation, response));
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
// Zotero page where the user approves reading their personal library. Zotero
// sends the user back to callback.
async function startAuthorization(callback: string): Promise<{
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
    ),
  );
  const authorize = new URL(`${readZoteroOrigins().oauth}/oauth/authorize`);
  authorize.searchParams.set("oauth_token", tokens.oauthToken);
  authorize.searchParams.set("name", SITE_COPY.name);
  authorize.searchParams.set("library_access", "1");
  authorize.searchParams.set("notes_access", "0");
  authorize.searchParams.set("write_access", "0");
  authorize.searchParams.set("all_groups", "none");
  return {
    token: tokens.oauthToken,
    secret: tokens.oauthTokenSecret,
    authorizeUrl: authorize.toString(),
  };
}

// The API key Zotero issues once the user approved the temporary token.
async function finishAuthorization({
  token,
  secret,
  verifier,
}: {
  readonly token: string;
  readonly secret: string;
  readonly verifier: string;
}): Promise<string> {
  const operation = "finishAuthorization";
  const tokens = tokensOf(
    operation,
    await tokenRequest(
      { operation, path: "/oauth/access" },
      [
        ["oauth_token", token],
        ["oauth_verifier", verifier],
      ],
      secret,
    ),
  );
  // Zotero's key is the token secret.
  return tokens.oauthTokenSecret;
}

// Whom the key belongs to, or "no-library" when it can't read their personal
// library: Zotero's page lets the user turn that off.
async function readAccess(
  apiKey: string,
): Promise<ZoteroAccess | "no-library"> {
  const operation = "readAccess";
  const response = await send(
    operation,
    `${readZoteroOrigins().api}/keys/current`,
    { headers: apiHeaders(apiKey) },
  );
  const {
    userID: userId,
    username,
    access,
  } = parsed(operation, KEY_RESPONSE, await jsonOf(operation, response));
  if (access === undefined) {
    return "no-library";
  }
  return { zoteroUserId: String(userId), username };
}

// Deletes the key at Zotero, as disconnecting does. "not-revoked" when Zotero
// didn't confirm it, so the key may still work. A key that Zotero refuses or no
// longer has is revoked already.
async function deleteKey(apiKey: string): Promise<"revoked" | "not-revoked"> {
  try {
    await send("deleteKey", `${readZoteroOrigins().api}/keys/current`, {
      method: "DELETE",
      headers: apiHeaders(apiKey),
    });
  } catch (error) {
    if (!(error instanceof ZoteroError)) {
      throw error;
    }
    if (error.kind === "unavailable" || error.kind === "busy") {
      return "not-revoked";
    }
  }
  return "revoked";
}

export type { ZoteroAccess };
export { deleteKey, finishAuthorization, readAccess, startAuthorization };
