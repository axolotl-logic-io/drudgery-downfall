// The parts that the replay's columns read from
// (src/server/features/health/activity-replay.ts).
import { eq, type SQL, sql, type WithSubquery } from "drizzle-orm";
import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  CLOCK,
  clock,
  openGrimoires,
} from "@/server/shared/db/open-grimoires.ts";
import {
  type StatementPart,
  statementPart,
} from "@/server/shared/db/statement-part.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface ReplayMoment {
  // The instant to replay to, the database's clock unless given.
  readonly clock?: SQL;
  // Whether to hold the account until the transaction ends.
  readonly isLocked?: boolean;
}

const ACCOUNT_FIELDS = {
  id: users.id,
  timeZone: users.timeZone,
  // JavaScript dates hold milliseconds, so the time is cut to those.
  since: sql`date_trunc('milliseconds', ${users.healthSince})`.mapWith(
    users.healthSince,
  ),
} as const;

const ACCOUNT: StatementPart<typeof ACCOUNT_FIELDS> = statementPart(
  "account",
  ACCOUNT_FIELDS,
);

const ME_FIELDS = {
  now: CLOCK.columns.now,
  // When the user's health began, or now for an account that is gone.
  since: sql`coalesce(${ACCOUNT.columns.since}, ${CLOCK.columns.now})`.mapWith(
    users.healthSince,
  ),
  timeZone:
    sql`coalesce(${ACCOUNT.columns.timeZone}, ${DEFAULT_TIME_ZONE})`.mapWith(
      users.timeZone,
    ),
  found: sql<boolean>`${ACCOUNT.columns.id} is not null`,
} as const;

// The user at the replay's moment, always one row.
const ME: StatementPart<typeof ME_FIELDS> = statementPart("me", ME_FIELDS);

// The clock, the account, ME, and OPEN_GRIMOIRES
// (src/server/shared/db/open-grimoires.ts), in the order they read each other.
function accountParts(
  user: UserId,
  { clock: instant, isLocked = false }: ReplayMoment,
): readonly WithSubquery[] {
  return [
    clock(instant),
    ACCOUNT.as((select) => {
      const account = select.from(users).where(eq(users.id, user));
      return isLocked ? account.for("update") : account;
    }),
    ME.as((select) =>
      select.from(CLOCK.table).leftJoin(ACCOUNT.table, sql`true`),
    ),
    openGrimoires(user),
  ];
}

export { accountParts, ME, type ReplayMoment };
