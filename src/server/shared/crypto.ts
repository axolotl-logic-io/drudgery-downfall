// The site's hashes, signatures and random text, over UTF-8 strings. Stored
// rows, emailed links and cookies hold these values, so another result would
// stop them from working.
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

function sha256(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

// The SHA-256 of the text, in hexadecimal. The site stores the tokens of
// emailed links in this form.
function hexSha256(text: string): string {
  return sha256(text).toString("hex");
}

// The HMAC of the message, keyed by the secret. Zotero's OAuth 1.0a needs
// SHA-1 (src/server/features/zotero/api/zotero-oauth.ts).
function hmac(
  algorithm: "sha1" | "sha256",
  secret: string,
  message: string,
): Buffer<ArrayBuffer> {
  return createHmac(algorithm, secret).update(message).digest();
}

// The HMAC-SHA-256 of the message, in hexadecimal: a key or a signature for one
// purpose, which the message names, from a secret shared by several.
function hexHmacSha256(secret: string, message: string): string {
  return hmac("sha256", secret, message).toString("hex");
}

// Whether two strings are equal, taking the same time however much of them
// matches. Their digests are compared, because timingSafeEqual needs equal
// lengths.
function isEqualInConstantTime(actual: string, expected: string): boolean {
  return timingSafeEqual(sha256(actual), sha256(expected));
}

// Text that holds this many random bytes.
function randomText(bytes: number, encoding: "hex" | "base64url"): string {
  return randomBytes(bytes).toString(encoding);
}

export { hexHmacSha256, hexSha256, hmac, isEqualInConstantTime, randomText };
