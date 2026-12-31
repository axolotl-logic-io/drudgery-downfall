// Stored rows, emailed links and cookies hold these values, so a changed result
// breaks them.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

function sha256(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

function hexSha256(text: string): string {
  return sha256(text).toString("hex");
}

function hmac(algorithm: "sha1" | "sha256", secret: string, message: string): Buffer<ArrayBuffer> {
  return createHmac(algorithm, secret).update(message).digest();
}

function hexHmacSha256(secret: string, message: string): string {
  return hmac("sha256", secret, message).toString("hex");
}

// timingSafeEqual needs equal lengths, so this compares digests.
function isEqualInConstantTime(actual: string, expected: string): boolean {
  return timingSafeEqual(sha256(actual), sha256(expected));
}

function randomText(bytes: number, encoding: "hex" | "base64url"): string {
  return randomBytes(bytes).toString(encoding);
}

function randomCode(characters: string, length: number): string {
  return Array.from({ length }, () => characters.charAt(randomInt(characters.length))).join("");
}

export { hexHmacSha256, hexSha256, hmac, isEqualInConstantTime, randomCode, randomText };
