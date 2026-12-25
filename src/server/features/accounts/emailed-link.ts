import { randomText } from "@/server/shared/crypto.ts";
import { readLinkOriginSetting } from "@/server/shared/env.ts";

const TOKEN_BYTES = 32;
// A token as tokens are made: 32 bytes in base64url, without padding.
const TOKEN_FORMAT = /^[\w-]{43}$/u;

function newToken(): string {
  return randomText(TOKEN_BYTES, "base64url");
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

export { linkOrigin, newToken, TOKEN_FORMAT };
