import {
  hexadecimal,
  hexSha256,
} from "@/server/infrastructure/crypto/hexadecimal.ts";
import { hmacSha256 } from "@/server/infrastructure/crypto/hmac.ts";
import { readLinkOriginSetting } from "@/server/infrastructure/env.ts";

const TOKEN_BYTES = 32;
// A token as tokens are made: 32 bytes in base64url, without padding.
const TOKEN_FORMAT = /^[\w-]{43}$/u;
const BASE64_PADDING = /[=]+$/u;

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(BASE64_PADDING, "");
}

// The token's SHA-256, in hexadecimal, as the site stores emailed links'
// tokens.
function hashToken(token: string): Promise<string> {
  return hexSha256(token);
}

// The HMAC-SHA-256 of message under key, in hexadecimal: a key for one
// purpose derived from a secret shared by several.
async function deriveKey(key: string, message: string): Promise<string> {
  return hexadecimal(await hmacSha256(key, message));
}

// The site's configured origin for emailed links and OAuth callbacks.
function linkOrigin(): string {
  const url = URL.parse(readLinkOriginSetting());
  if (
    url === null ||
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username !== "" ||
    url.password !== "" ||
    url.href !== `${url.origin}/`
  ) {
    throw new Error(
      "The configured site origin must be an HTTP or HTTPS origin.",
    );
  }
  return url.origin;
}

export { deriveKey, hashToken, linkOrigin, newToken, TOKEN_FORMAT };
