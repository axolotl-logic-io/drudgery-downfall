import { readLinkOriginSetting } from "@/server/infrastructure/env.ts";

const TOKEN_BYTES = 32;
const HEXADECIMAL = 16;
const BYTE_HEX_DIGITS = 2;
// A token as tokens are made: 32 bytes in base64url, without padding.
const TOKEN_FORMAT = /^[\w-]{43}$/u;
const BASE64_PADDING = /[=]+$/u;
const ENCODER = new TextEncoder();

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(BASE64_PADDING, "");
}

function hexadecimal(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(HEXADECIMAL).padStart(BYTE_HEX_DIGITS, "0"),
  ).join("");
}

// The token's SHA-256, in hexadecimal, as the site stores emailed links'
// tokens.
async function hashToken(token: string): Promise<string> {
  return hexadecimal(
    await crypto.subtle.digest("SHA-256", ENCODER.encode(token)),
  );
}

// The HMAC-SHA-256 of message under key, in hexadecimal: a key for one
// purpose derived from a secret shared by several.
async function deriveKey(key: string, message: string): Promise<string> {
  const hmacKey = await crypto.subtle.importKey(
    "raw",
    ENCODER.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hexadecimal(
    await crypto.subtle.sign("HMAC", hmacKey, ENCODER.encode(message)),
  );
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
