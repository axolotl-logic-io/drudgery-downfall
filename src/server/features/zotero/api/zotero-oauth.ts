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

const UNRESERVED_EXTRA = /[!'()*]/gu;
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

// OAuth 1.0a sorts encoded parameters by byte value.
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
  // Zotero gives the API key as the token secret.
  return tokens.oauthTokenSecret;
}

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
