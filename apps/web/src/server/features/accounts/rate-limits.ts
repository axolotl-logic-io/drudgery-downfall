// The site's rate limits: how many sign-in emails may be asked for, so that
// no one can flood an inbox or Resend's quota, or keep someone else from
// signing in; and how many grimoire invitations a user may send, since each
// one emails an address the inviter chose.
//
// Each limit counts requests under its own key in the rate_limits table,
// within one fixed window per key that starts at the key's first request,
// with one atomic upsert per key. A key names a client by its client key,
// and an address only by the address's HMAC, keyed by
// SESSION_SECRET, so the table holds no address. Counting also deletes rows
// whose windows have passed, a few at a time, so the table doesn't grow
// forever.

import { type SQL, sql } from "drizzle-orm";
import { INVITATIONS_PER_HOUR } from "@/constants/features/grimoires/grimoires.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  addressAndClientKey,
  addressHmac,
  addressKey,
  clientKeyOf,
} from "@/server/features/accounts/rate-limit-keys.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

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
// Sending grimoire invitations, counted per inviter across every grimoire.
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
const INVITER_PREFIX = "grimoire-invitation:";

// The latest start of a window that has passed at `now`.
function passedStart(windowMinutes: number, now: Date): SQL {
  const start = new Date(now.getTime() - windowMinutes * MS_PER_MINUTE);
  return databaseInstant(start);
}

interface Counting {
  readonly key: string;
  readonly limit: RateLimit;
  readonly now: Date;
  // How many requests to count, from the row of `from`: 1 unless given.
  readonly increment?: SQL;
  // What the statement counts from: one row to count, or none not to.
  readonly from: SQL;
}

// The part of a statement that counts requests under the key at `now`, in
// its window, or in a new one starting now if the last one has passed. It
// answers the key's count.
function counted({ key, limit, now, increment = sql`1`, from }: Counting): SQL {
  const passed = sql`${rateLimits.windowStartedAt} <= ${passedStart(limit.windowMinutes, now)}`;
  return sql`
    insert into ${rateLimits} (key, count, window_started_at)
    select ${key}, ${increment}, ${databaseInstant(now)}
    from ${from}
    on conflict (key) do update set
      count = case when ${passed} then excluded.count
        else ${rateLimits.count} + excluded.count end,
      window_started_at = case when ${passed} then excluded.window_started_at
        else ${rateLimits.windowStartedAt} end
    returning count
  `;
}

// The part of a statement that deletes up to EXPIRED_ROWS_PER_COUNT rows
// whose windows have passed, skipping any another request holds, so that it
// never waits. It leaves the statement's own keys, which the statement may be
// starting new windows for.
function expiredCounts(keys: readonly string[], now: Date): SQL {
  return sql`
    delete from ${rateLimits} where key = any(array(
      select key from ${rateLimits}
      where window_started_at <= ${passedStart(LONGEST_WINDOW_MINUTES, now)}
        and key <> all(${sql.param(keys)}::text[])
      limit ${EXPIRED_ROWS_PER_COUNT}
      for update skip locked
    ))
  `;
}

// The part of a statement that deletes up to EXPIRED_ROWS_PER_COUNT sign-in
// links that expired over an hour ago. Better Auth's own cleanup is off
// (src/server/features/accounts/better-auth.ts), as it deletes them all while
// someone signs in.
const EXPIRED_LINKS: SQL = sql`
  delete from ${verifications} where id = any(array(
    select id from ${verifications}
    where expires_at < statement_timestamp() - interval '1 hour'
    limit ${EXPIRED_ROWS_PER_COUNT}
    for update skip locked
  ))
`;

// Whether a request that has just been counted may go ahead.
type LimitAnswer = "allowed" | "limited";

interface RequestCounts extends Record<string, unknown> {
  readonly pair: number;
  readonly client: number;
  readonly address: number;
}

// Counts a request for a sign-in link to the address from the client, and
// answers "allowed" when it is within every limit. Every request counts
// against the address-and-client and the client limits; it counts against the
// address's only when it is within those two. The same statement runs
// whatever the answer, so the time taken reveals nothing. Each count selects
// from the ones before it, so that every request takes their rows in one
// order.
async function countSignInLinkRequest(
  address: string,
  clientKey: string,
  now: Date,
): Promise<LimitAnswer> {
  const hmac = await addressHmac(address);
  const pairKey = addressAndClientKey(hmac, clientKey);
  const clientRowKey = clientKeyOf(clientKey);
  const addressRowKey = addressKey(hmac);
  const byPair = counted({
    key: pairKey,
    limit: ADDRESS_AND_CLIENT_LIMIT,
    now,
    from: sql`(select) as request`,
  });
  const byClient = counted({
    key: clientRowKey,
    limit: CLIENT_LIMIT,
    now,
    from: sql`by_pair`,
  });
  const byAddress = counted({
    key: addressRowKey,
    limit: ADDRESS_LIMIT,
    now,
    increment: sql`case when by_pair.count <= ${ADDRESS_AND_CLIENT_LIMIT.requests}
      and by_client.count <= ${CLIENT_LIMIT.requests} then 1 else 0 end`,
    from: sql`by_pair, by_client`,
  });
  const { rows } = await withAppErrors("countSignInLinkRequest", () =>
    getDb().execute<RequestCounts>(sql`
      with by_pair as (${byPair}),
      by_client as (${byClient}),
      by_address as (${byAddress}),
      expired_counts as (${expiredCounts([pairKey, clientRowKey, addressRowKey], now)}),
      expired_links as (${EXPIRED_LINKS})
      select by_pair.count as pair, by_client.count as client,
        by_address.count as address
      from by_pair, by_client, by_address
    `),
  );
  const [counts] = rows;
  if (
    counts !== undefined &&
    counts.pair <= ADDRESS_AND_CLIENT_LIMIT.requests &&
    counts.client <= CLIENT_LIMIT.requests &&
    counts.address <= ADDRESS_LIMIT.requests
  ) {
    return "allowed";
  }
  return "limited";
}

interface InvitationCounting {
  // Counts an invitation for each row of `from`, one or none.
  readonly counted: SQL;
  readonly expired: SQL;
  readonly limit: number;
}

// The parts of the statement that saves a grimoire invitation that count it
// against its inviter's limit and delete expired counts.
function invitationCounting(
  inviter: UserId,
  now: Date,
  { increment, from }: Required<Pick<Counting, "increment" | "from">>,
): InvitationCounting {
  const key = `${INVITER_PREFIX}${inviter}`;
  return {
    counted: counted({ key, limit: INVITATION_LIMIT, now, increment, from }),
    expired: expiredCounts([key], now),
    limit: INVITATION_LIMIT.requests,
  };
}

export type { LimitAnswer };
export { countSignInLinkRequest, invitationCounting };
