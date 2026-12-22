// The keys that sign-in requests are counted under in the rate_limits table
// (rate-limits.ts). A key names a client by its client key, and an address
// only by the address's HMAC, keyed by SESSION_SECRET, so the table holds no
// address.

import { hexadecimal } from "@/server/infrastructure/crypto/hexadecimal.ts";
import { hmacSha256 } from "@/server/infrastructure/crypto/hmac.ts";
import { readSessionSecret } from "@/server/infrastructure/env.ts";
import { normalizeEmail } from "@/shared/text/accounts/email.ts";

// Sets the address HMAC apart from every other use of SESSION_SECRET.
const ADDRESS_KEY_LABEL = "drudgery-downfall rate-limit address\n";
// Each limit's keys start with its own prefix.
const ADDRESS_PREFIX = "address:";
const ADDRESS_AND_CLIENT_PREFIX = "address-client:";
const CLIENT_PREFIX = "client:";

// The address's HMAC, in hexadecimal, as the keys name it.
async function addressHmac(address: string): Promise<string> {
  const digest = await hmacSha256(
    readSessionSecret(),
    `${ADDRESS_KEY_LABEL}${normalizeEmail(address)}`,
  );
  return hexadecimal(digest);
}

function addressKey(hmac: string): string {
  return `${ADDRESS_PREFIX}${hmac}`;
}

// The HMAC's length is fixed, so the client is everything after it.
function addressAndClientKey(hmac: string, clientKey: string): string {
  return `${ADDRESS_AND_CLIENT_PREFIX}${hmac}:${clientKey}`;
}

function clientKeyOf(clientKey: string): string {
  return `${CLIENT_PREFIX}${clientKey}`;
}

export { addressAndClientKey, addressHmac, addressKey, clientKeyOf };
