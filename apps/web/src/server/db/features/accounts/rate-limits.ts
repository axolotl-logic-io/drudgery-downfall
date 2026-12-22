// The site's rate limits: how many sign-in emails may be asked for, so that
// no one can flood an inbox or Resend's quota, or keep someone else from
// signing in; and how many quest invitations a user may send, since each
// one emails an address the inviter chose.
//
// Each limit counts requests under its own key in the rate_limits table,
// within one fixed window per key that starts at the key's first request,
// with one atomic upsert per key. A key names a client by its client key,
// and an address only by the address's HMAC, keyed by
// SESSION_SECRET, so the table holds no address. Counting also deletes rows whose windows have
// passed, a few at a time, so the table doesn't grow forever.

import { inArray, lte, type SQL, sql } from "drizzle-orm";
import type { PgInsertValue } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/ids.ts";
import {
  addressAndClientKey,
  addressHmac,
  addressKey,
  clientKeyOf,
} from "@/server/db/features/accounts/rate-limit-keys.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { rateLimits } from "@/server/db/tables/rate-limits.ts";
import { INVITATIONS_PER_HOUR } from "@/shared/constants/grimoires.ts";

const MS_PER_MINUTE = 60_000;

interface RateLimit {
  // Requests allowed within one window.
  readonly requests: number;
  readonly windowMinutes: number;
}

// Asking for a sign-in link, from the sign-in page, is
// limited per address and client, so a client can ask for a few links to an
// address; per address across every client, so an inbox gets at most a few
// more, counting only requests within the first limit, so one client alone
// can't use up an address's links; and per client, across every address it
// asks for.
const ADDRESS_AND_CLIENT_LIMIT: RateLimit = { requests: 3, windowMinutes: 15 };
const ADDRESS_LIMIT: RateLimit = { requests: 10, windowMinutes: 15 };
const CLIENT_LIMIT: RateLimit = { requests: 20, windowMinutes: 60 };
// Sending quest invitations, counted per inviter across every quest.
const INVITATION_LIMIT: RateLimit = {
  requests: INVITATIONS_PER_HOUR,
  windowMinutes: 60,
};
// After the longest window, a row counts nothing, so it can be deleted.
const LONGEST_WINDOW_MINUTES: number = Math.max(
  ADDRESS_AND_CLIENT_LIMIT.windowMinutes,
  ADDRESS_LIMIT.windowMinutes,
  CLIENT_LIMIT.windowMinutes,
  INVITATION_LIMIT.windowMinutes,
);
// The most rows one count deletes.
const EXPIRED_ROWS_PER_COUNT = 100;

// An inviter's keys start with this.
const INVITER_PREFIX = "quest-invitation:";

function windowStartCutoff(limit: RateLimit, now: Date): Date {
  return new Date(now.getTime() - limit.windowMinutes * MS_PER_MINUTE);
}

// The upsert that counts requests under a key.
interface Counting {
  // The key's row when it has none: the request, in a window starting now.
  readonly values: PgInsertValue<typeof rateLimits>;
  // The key's row when it has one: the request in its window, or in a new
  // one starting now if the last one has passed.
  readonly set: { readonly count: SQL; readonly windowStartedAt: SQL };
}

// Counts `increment` (1 unless given) requests under the key at `now`.
function counting(
  key: string,
  limit: RateLimit,
  { now, increment = sql`1` }: { readonly now: Date; readonly increment?: SQL },
): Counting {
  const windowPassed = sql`${rateLimits.windowStartedAt} <= ${windowStartCutoff(limit, now).toISOString()}::timestamptz`;
  return {
    values: { key, count: increment, windowStartedAt: now },
    set: {
      count: sql`case when ${windowPassed} then ${increment} else ${rateLimits.count} + ${increment} end`,
      windowStartedAt: sql`case when ${windowPassed} then ${now.toISOString()}::timestamptz else ${rateLimits.windowStartedAt} end`,
    },
  };
}

// Up to EXPIRED_ROWS_PER_COUNT rows whose windows have passed, skipping any
// another request holds, so that deleting them never waits.
function expiredRows(db: Database, now: Date): SQL {
  const cutoff = new Date(
    now.getTime() - LONGEST_WINDOW_MINUTES * MS_PER_MINUTE,
  );
  return inArray(
    rateLimits.key,
    db
      .select({ key: rateLimits.key })
      .from(rateLimits)
      .where(lte(rateLimits.windowStartedAt, cutoff))
      .limit(EXPIRED_ROWS_PER_COUNT)
      .for("update", { skipLocked: true }),
  );
}

// Whether a request that has just been counted may go ahead.
type LimitAnswer = "allowed" | "limited";

// Whether the count under the key, as this transaction sees it, is within
// the limit.
function isWithin(key: string, limit: RateLimit): SQL {
  return sql`exists (select 1 from ${rateLimits} "counted" where "counted"."key" = ${key} and "counted"."count" <= ${limit.requests})`;
}

// Counts a request for a sign-in link to the address from the client, and
// answers "allowed" when it is within every limit. Every request counts
// against the address-and-client and the client limits; it counts against the
// address's only when it is within those two. The same queries run whatever
// the answer, so the time taken reveals nothing.
async function countSignInLinkRequest(
  address: string,
  clientKey: string,
  now: Date,
): Promise<LimitAnswer> {
  const hmac = await addressHmac(address);
  const pairKey = addressAndClientKey(hmac, clientKey);
  const clientRowKey = clientKeyOf(clientKey);
  const withinOthers = sql`case when ${isWithin(pairKey, ADDRESS_AND_CLIENT_LIMIT)} and ${isWithin(clientRowKey, CLIENT_LIMIT)} then 1 else 0 end`;
  const byPair = counting(pairKey, ADDRESS_AND_CLIENT_LIMIT, { now });
  const byClient = counting(clientRowKey, CLIENT_LIMIT, { now });
  const byAddress = counting(addressKey(hmac), ADDRESS_LIMIT, {
    now,
    increment: withinOthers,
  });
  const counts = await writeTransaction(
    "countSignInLinkRequest",
    async (tx) => {
      const [forPair] = await tx
        .insert(rateLimits)
        .values(byPair.values)
        .onConflictDoUpdate({ target: rateLimits.key, set: byPair.set })
        .returning({ count: rateLimits.count });
      const [forClient] = await tx
        .insert(rateLimits)
        .values(byClient.values)
        .onConflictDoUpdate({ target: rateLimits.key, set: byClient.set })
        .returning({ count: rateLimits.count });
      // Last of the counts, as it reads the two before it.
      const [forAddress] = await tx
        .insert(rateLimits)
        .values(byAddress.values)
        .onConflictDoUpdate({ target: rateLimits.key, set: byAddress.set })
        .returning({ count: rateLimits.count });
      await tx.delete(rateLimits).where(expiredRows(tx, now));
      return { forPair, forClient, forAddress };
    },
  );
  if (
    (counts.forPair?.count ?? 0) <= ADDRESS_AND_CLIENT_LIMIT.requests &&
    (counts.forClient?.count ?? 0) <= CLIENT_LIMIT.requests &&
    (counts.forAddress?.count ?? 0) <= ADDRESS_LIMIT.requests
  ) {
    return "allowed";
  }
  return "limited";
}

// Counts a quest invitation the inviter sends, inside tx, the transaction
// that saves it, and answers "allowed" when it is within the inviter's limit.
async function countGrimoireInvitation(
  tx: Database,
  inviter: UserId,
  now: Date,
): Promise<LimitAnswer> {
  const byInviter = counting(`${INVITER_PREFIX}${inviter}`, INVITATION_LIMIT, {
    now,
  });
  const [counted] = await tx
    .insert(rateLimits)
    .values(byInviter.values)
    .onConflictDoUpdate({ target: rateLimits.key, set: byInviter.set })
    .returning({ count: rateLimits.count });
  await tx.delete(rateLimits).where(expiredRows(tx, now));
  if ((counted?.count ?? 0) <= INVITATION_LIMIT.requests) {
    return "allowed";
  }
  return "limited";
}

export type { LimitAnswer };
export { countGrimoireInvitation, countSignInLinkRequest };
