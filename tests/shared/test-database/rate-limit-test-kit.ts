// Ends rate-limit windows, as after the wait, by deleting their rows.

import { sql } from "drizzle-orm";
import { clientNetwork } from "@/server/features/accounts/client-key.ts";
import {
  addressAndClientKey,
  addressHmac,
  addressKey,
  clientKeyOf,
} from "@/server/features/accounts/rate-limit-keys.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";

// Every window of the address, from any client, or of the client at an IP
// address, for any address.
async function endRateLimitWindowsFor(
  ended: { readonly address: string } | { readonly clientKey: string },
): Promise<void> {
  if ("address" in ended) {
    const hmac = addressHmac(ended.address);
    await getDb()
      .delete(rateLimits)
      .where(
        sql`${rateLimits.key} = ${addressKey(hmac)} or starts_with(${rateLimits.key}, ${addressAndClientKey(hmac, "")})`,
      );
    return;
  }
  const clientKey = clientNetwork(ended.clientKey);
  // Every address's HMAC has one length, so the client starts at one place.
  const anyPair = addressAndClientKey(addressHmac(""), "");
  const pairPrefix = anyPair.slice(0, anyPair.indexOf(":") + 1);
  await getDb()
    .delete(rateLimits)
    .where(
      sql`${rateLimits.key} = ${clientKeyOf(clientKey)} or (starts_with(${rateLimits.key}, ${pairPrefix}) and substr(${rateLimits.key}, ${anyPair.length + 1}::int) = ${clientKey})`,
    );
}

export { endRateLimitWindowsFor };
