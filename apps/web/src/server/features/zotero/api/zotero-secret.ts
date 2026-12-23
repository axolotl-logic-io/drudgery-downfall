// Authenticated encryption at rest for Zotero API keys and temporary OAuth
// token secrets. Each sealed value is bound to its row's owner and purpose so
// ciphertexts cannot be moved across users, tokens or tables. Values stored
// before sealing was deployed lack the "enc:v1:" prefix and open unchanged
// until the user next connects.

import type { UserId } from "@/domain/shared/ids.ts";
import { hmacSha256 } from "@/server/shared/crypto/hmac.ts";
import { readSessionSecret } from "@/server/shared/env.ts";

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder("utf-8", { fatal: true });

// Domain-separated label deriving the Zotero AES-256-GCM key from SESSION_SECRET.
const ZOTERO_SECRET_KEY_LABEL = "drudgery-downfall zotero secret v1\n";
const AES_GCM = "AES-GCM";
const IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const FORMAT_PREFIX = "enc:";
const SEALED_PREFIX = "enc:v1:";
const BASE64_PADDING = /[=]+$/u;

// A stored credential that this deployment can't open: it was sealed under
// another SESSION_SECRET or for another row, or it is damaged. Its message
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

async function zoteroSecretKey(): Promise<CryptoKey> {
  const keyBytes = await hmacSha256(
    readSessionSecret(),
    ZOTERO_SECRET_KEY_LABEL,
  );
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
  const key = await zoteroSecretKey();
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
  return `${SEALED_PREFIX}${toBase64Url(iv)}.${toBase64Url(new Uint8Array(ciphertext))}`;
}

// Decrypts and authenticates a stored Zotero credential for its row owner and
// purpose, or returns an unprefixed pre-deployment credential unchanged. Throws
// a ZoteroSecretError when it can't be opened.
async function openZoteroSecret(
  stored: string,
  context: ZoteroSecretContext,
): Promise<string> {
  if (!stored.startsWith(FORMAT_PREFIX)) {
    return stored;
  }
  const [ivPart, ciphertextPart, extraPart] = stored
    .slice(SEALED_PREFIX.length)
    .split(".");
  if (
    !stored.startsWith(SEALED_PREFIX) ||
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
  const key = await zoteroSecretKey();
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

export { openZoteroSecret, sealZoteroSecret, ZoteroSecretError };
