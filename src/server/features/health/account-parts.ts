import { eq, type SQL, sql, type WithSubquery } from "drizzle-orm";
import { CLOCK, clock, openGrimoires } from "@/server/shared/db/open-grimoires.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type StatementPart, statementPart } from "@/server/shared/db/statement-part.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface ReplayMoment {
  readonly clock?: SQL;
  readonly isLocked?: boolean;
}

const ACCOUNT_FIELDS = {
  timeZone: users.timeZone,
  since: sql`date_trunc('milliseconds', ${users.healthSince})`.mapWith(users.healthSince),
} as const;

const ACCOUNT: StatementPart<typeof ACCOUNT_FIELDS> = statementPart("account", ACCOUNT_FIELDS);

const ME_FIELDS = {
  now: CLOCK.columns.now,
  since: ACCOUNT.columns.since,
  timeZone: ACCOUNT.columns.timeZone,
} as const;

const ME: StatementPart<typeof ME_FIELDS> = statementPart("me", ME_FIELDS);

function accountParts(
  user: UserRef,
  { clock: instant, isLocked = false }: ReplayMoment,
): readonly WithSubquery[] {
  return [
    clock(instant),
    ACCOUNT.as((select) => {
      const account = select.from(users).where(eq(users.id, user));
      return isLocked ? account.for("update") : account;
    }),
    ME.as((select) => select.from(CLOCK.table).crossJoin(ACCOUNT.table)),
    openGrimoires(user),
  ];
}

export { accountParts, ME, type ReplayMoment };
