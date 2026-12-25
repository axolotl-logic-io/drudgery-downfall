import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { hexHmacSha256 } from "@/server/shared/crypto.ts";
import { readSessionSecret } from "@/server/shared/env.ts";

const ADDRESS_KEY_LABEL = "drudgery-downfall rate-limit address\n";
const ADDRESS_PREFIX = "address:";
const ADDRESS_AND_CLIENT_PREFIX = "address-client:";
const CLIENT_PREFIX = "client:";

function addressHmac(address: string): string {
  return hexHmacSha256(
    readSessionSecret(),
    `${ADDRESS_KEY_LABEL}${normalizeEmail(address)}`,
  );
}

function addressKey(hmac: string): string {
  return `${ADDRESS_PREFIX}${hmac}`;
}

function addressAndClientKey(hmac: string, clientKey: string): string {
  return `${ADDRESS_AND_CLIENT_PREFIX}${hmac}:${clientKey}`;
}

function clientKeyOf(clientKey: string): string {
  return `${CLIENT_PREFIX}${clientKey}`;
}

export { addressAndClientKey, addressHmac, addressKey, clientKeyOf };
