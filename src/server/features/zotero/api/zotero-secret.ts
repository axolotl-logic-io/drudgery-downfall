// Authenticated encryption at rest for Zotero API keys and temporary OAuth
// token secrets. Each sealed value is bound to its row's owner and purpose so
// ciphertexts cannot be moved across users, tokens or tables. The prefix says
// which secret sealed a value: ZOTERO_KEY_SECRET, or SESSION_SECRET when that
// was unset. Values stored before sealing was deployed have no prefix and open
// unchanged, until scripts/ops/seal-zotero-keys.ts has sealed them. That script
// imports this file outside Next, so it uses no @/ imports of values.

import { hmac } from "#src/server/shared/crypto.ts";
import {
  readSessionSecret,
  readZoteroKeySecretIfSet,
} from "#src/server/shared/env.ts";
import type { UserId } from "@/domain/shared/ids.ts";

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder("utf-8", { fatal: true });

// Domain-separated label deriving the Zotero AES-256-GCM key from the secret.
const ZOTERO_SECRET_KEY_LABEL = "drudgery-downfall zotero secret v1\n";
const AES_GCM = "AES-GCM";
const IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const FORMAT_PREFIX = "enc:";
const SESSION_SECRET_PREFIX = "enc:v1:";
const KEY_SECRET_PREFIX = "enc:v2:";
const BASE64_PADDING = /[=]+$/u;

// A stored credential that this deployment can't open: it was sealed under
// another secret or for another row, or it is damaged. Its message
// holds nothing of the credential, so it can be logged.
class ZoteroSecretError extends Error {
  constructor(problem: string, options?: ErrorOptions) {
    super(`A stored Zotero credential ${problem}`, options);
    this.name = "ZoteroSecretError";
  }
}

// Which row and owner a Zotero credential belongs to.
type ZoteroSecretContext =
  | {
      readonly kind: "connection";
      readonly owner: UserId;
    }
  | {
      readonly kind: "authorization";
      readonly owner: UserId;
      readonly token: string;
    };

function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    "",
  );
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(BASE64_PADDING, "");
}

function fromBase64Url(encoded: string): Uint8Array<ArrayBuffer> {
  let binary: string;
  try {
    binary = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
  } catch (error) {
    throw new ZoteroSecretError("isn't base64url.", { cause: error });
  }
  // atob accepts unpadded input. Check the canonical form before using it.
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  if (toBase64Url(bytes) !== encoded) {
    throw new ZoteroSecretError("isn't base64url.");
  }
  return bytes;
}

function additionalDataOf(
  context: ZoteroSecretContext,
): Uint8Array<ArrayBuffer> {
  if (context.kind === "connection") {
    return ENCODER.encode(`zotero-connection:${context.owner}`);
  }
  return ENCODER.encode(
    `zotero-authorization:${context.owner}:${context.token}`,
  );
}

// Whether ZOTERO_KEY_SECRET sealed the stored credential.
function isSealedWithKeySecret(stored: string): boolean {
  return stored.startsWith(KEY_SECRET_PREFIX);
}

// The secret that sealed the stored credential.
function sealingSecret(stored: string): string {
  if (stored.startsWith(SESSION_SECRET_PREFIX)) {
    return readSessionSecret();
  }
  if (!isSealedWithKeySecret(stored)) {
    throw new ZoteroSecretError("has an unknown format.");
  }
  const keySecret = readZoteroKeySecretIfSet();
  if (keySecret === undefined) {
    throw new ZoteroSecretError("needs ZOTERO_KEY_SECRET, which is not set.");
  }
  return keySecret;
}

function zoteroSecretKey(secret: string): Promise<CryptoKey> {
  const keyBytes = hmac("sha256", secret, ZOTERO_SECRET_KEY_LABEL);
  return crypto.subtle.importKey("raw", keyBytes, { name: AES_GCM }, false, [
    "encrypt",
    "decrypt",
  ]);
}

// Encrypts and authenticates a Zotero credential for its row owner and purpose.
async function sealZoteroSecret(
  plaintext: string,
  context: ZoteroSecretContext,
): Promise<string> {
  const keySecret = readZoteroKeySecretIfSet();
  const prefix =
    keySecret === undefined ? SESSION_SECRET_PREFIX : KEY_SECRET_PREFIX;
  const key = await zoteroSecretKey(keySecret ?? readSessionSecret());
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: AES_GCM,
      iv,
      additionalData: additionalDataOf(context),
    },
    key,
    ENCODER.encode(plaintext),
  );
  return `${prefix}${toBase64Url(iv)}.${toBase64Url(new Uint8Array(ciphertext))}`;
}

// Decrypts and authenticates a stored Zotero credential for its row owner and
// purpose. Throws a ZoteroSecretError when it can't be opened. Returns an
// unprefixed credential, from before sealing was deployed, unchanged: that
// branch can go once scripts/ops/seal-zotero-keys.ts has run in production.
async function openZoteroSecret(
  stored: string,
  context: ZoteroSecretContext,
): Promise<string> {
  if (!stored.startsWith(FORMAT_PREFIX)) {
    return stored;
  }
  const secret = sealingSecret(stored);
  // Both prefixes have the same length.
  const [ivPart, ciphertextPart, extraPart] = stored
    .slice(KEY_SECRET_PREFIX.length)
    .split(".");
  if (
    ivPart === undefined ||
    ciphertextPart === undefined ||
    extraPart !== undefined
  ) {
    throw new ZoteroSecretError("has an unknown format.");
  }
  const iv = fromBase64Url(ivPart);
  const ciphertext = fromBase64Url(ciphertextPart);
  if (iv.byteLength !== IV_BYTES || ciphertext.byteLength < GCM_TAG_BYTES) {
    throw new ZoteroSecretError("has the wrong length.");
  }
  const key = await zoteroSecretKey(secret);
  let decrypted: ArrayBuffer;
  try {
    decrypted = await crypto.subtle.decrypt(
      {
        name: AES_GCM,
        iv,
        additionalData: additionalDataOf(context),
      },
      key,
      ciphertext,
    );
  } catch (error) {
    throw new ZoteroSecretError("can't be decrypted.", { cause: error });
  }
  return DECODER.decode(decrypted);
}

export {
  isSealedWithKeySecret,
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
};
