// scripts/ops/seal-zotero-keys.ts imports this outside Next, so import no
// values through @/.

import { hmac } from "#src/server/shared/crypto.ts";
import {
  readSessionSecret,
  readZoteroKeySecretIfSet,
} from "#src/server/shared/env.ts";
import type { UserId } from "@/domain/shared/ids.ts";

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder("utf-8", { fatal: true });

const ZOTERO_SECRET_KEY_LABEL = "drudgery-downfall zotero secret v1\n";
const AES_GCM = "AES-GCM";
const IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const FORMAT_PREFIX = "enc:";
const SESSION_SECRET_PREFIX = "enc:v1:";
const KEY_SECRET_PREFIX = "enc:v2:";

class ZoteroSecretError extends Error {
  constructor(problem: string, options?: ErrorOptions) {
    super(`A stored Zotero credential ${problem}`, options);
    this.name = "ZoteroSecretError";
  }
}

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

function isSealedWithKeySecret(stored: string): boolean {
  return stored.startsWith(KEY_SECRET_PREFIX);
}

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
  return `${prefix}${Buffer.from(iv).toString("base64url")}.${Buffer.from(ciphertext).toString("base64url")}`;
}

// An unprefixed credential was stored before sealing.
async function openZoteroSecret(
  stored: string,
  context: ZoteroSecretContext,
): Promise<string> {
  if (!stored.startsWith(FORMAT_PREFIX)) {
    return stored;
  }
  const secret = sealingSecret(stored);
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
  const iv = Buffer.from(ivPart, "base64url");
  const ciphertext = Buffer.from(ciphertextPart, "base64url");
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
