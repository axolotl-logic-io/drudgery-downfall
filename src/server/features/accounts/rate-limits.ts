import { type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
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
import { INVITATIONS_PER_HOUR } from "@/shared/constants/grimoires.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";

interface RateLimit {
  readonly requests: number;
  readonly windowMinutes: number;
}

interface NamedLimit extends RateLimit {
  /** Begins the key of each count. A new name starts every count again. */
  readonly name: string;
}

const ADDRESS_AND_CLIENT_LIMIT: RateLimit = { requests: 3, windowMinutes: 15 };
const ADDRESS_LIMIT: RateLimit = { requests: 10, windowMinutes: 15 };
const CLIENT_LIMIT: RateLimit = { requests: 20, windowMinutes: 60 };
const INVITATION_LIMIT: NamedLimit = {
  name: "grimoire-invitation",
  requests: INVITATIONS_PER_HOUR,
  windowMinutes: 60,
};
// No limit anywhere can use a longer window, because expired counts are deleted
// after this.
const LONGEST_WINDOW_MINUTES: number = Math.max(
  ADDRESS_AND_CLIENT_LIMIT.windowMinutes,
  ADDRESS_LIMIT.windowMinutes,
  CLIENT_LIMIT.windowMinutes,
  INVITATION_LIMIT.windowMinutes,
);
const EXPIRED_ROWS_PER_COUNT = 100;

function passedStart(windowMinutes: number, now: Date): SQL {
  const start = new Date(now.getTime() - windowMinutes * MS_PER_MINUTE);
  return databaseInstant(start);
}

interface Counting {
  readonly key: string;
  readonly limit: RateLimit;
  readonly now: Date;
  readonly increment?: SQL;
  readonly from: SQL;
}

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

const EXPIRED_LINKS: SQL = sql`
  delete from ${verifications} where id = any(array(
    select id from ${verifications}
    where expires_at < statement_timestamp() - interval '1 hour'
    limit ${EXPIRED_ROWS_PER_COUNT}
    for update skip locked
  ))
`;

type LimitAnswer = "allowed" | "limited";

interface RequestCounts extends Record<string, unknown> {
  readonly pair: number;
  readonly client: number;
  readonly address: number;
}

// One statement runs whatever the answer, so the time taken reveals nothing.
async function countSignInLinkRequest(
  address: string,
  clientKey: string,
  now: Date,
): Promise<LimitAnswer> {
  const hmac = addressHmac(address);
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

function limitKey({ name }: NamedLimit, sender: string): string {
  return `${name}:${sender}`;
}

async function countRequest(limit: NamedLimit, sender: string, now: Date): Promise<LimitAnswer> {
  const key = limitKey(limit, sender);
  const { rows } = await getDb().execute<{ readonly count: number }>(sql`
    with counted as (${counted({ key, limit, now, from: sql`(select) as request` })}),
    expired_counts as (${expiredCounts([key], now)})
    select count from counted
  `);
  const [row] = rows;
  return row !== undefined && row.count <= limit.requests ? "allowed" : "limited";
}

/**
 * Counts a request from an account. When nobody is signed in, give the
 * request's headers instead, to count it for the network that sent it.
 */
function countSender(limit: NamedLimit, sender: UserId | Headers, now: Date): Promise<LimitAnswer> {
  const key =
    typeof sender === "string" ? `account:${sender}` : `client:${clientKeyFromHeaders(sender)}`;
  return countRequest(limit, key, now);
}

interface InvitationCounting {
  readonly counted: SQL;
  readonly expired: SQL;
  readonly limit: number;
}

function invitationCounting(
  inviter: UserId,
  now: Date,
  { increment, from }: Required<Pick<Counting, "increment" | "from">>,
): InvitationCounting {
  const key = limitKey(INVITATION_LIMIT, inviter);
  return {
    counted: counted({ key, limit: INVITATION_LIMIT, now, increment, from }),
    expired: expiredCounts([key], now),
    limit: INVITATION_LIMIT.requests,
  };
}

export type { LimitAnswer, NamedLimit };
export { countRequest, countSender, countSignInLinkRequest, invitationCounting };
