// What continuing from an emailed link saves besides the session: an invited
// account's sign-up.

import { eq, type SQL, sql } from "drizzle-orm";
import type { WithSubquery } from "drizzle-orm/subquery";
import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { accountGrimoireIds } from "@/server/shared/db/grimoire-read-cache.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// The name and time zone given at sign-up.
interface SignUpDetails {
  readonly name: string;
  readonly timeZone: string;
}

// The name to save at sign-up, or null when the one given isn't valid.
function signUpName({ name }: SignUpDetails): string | null {
  const checked = checkUserName(name);
  if (checked.kind !== "valid") {
    return null;
  }
  return checked.name;
}

// The time zone to save at sign-up: the one given when Postgres knows it,
// or else UTC.
function signUpTimeZone({ timeZone }: SignUpDetails): SQL {
  return sql`coalesce((select name from pg_timezone_names where name = ${timeZone} limit 1), ${DEFAULT_TIME_ZONE})`;
}

// The part of a statement that completes the sign-up of the account in its
// part named `account`. A signed-up account keeps its name and time zone, and
// an invited one stays invited without a valid name.
function signUpPart(
  tx: Transaction,
  account: string,
  details: SignUpDetails,
): WithSubquery {
  const accountPart = sql.identifier(account);
  const name = signUpName(details);
  return tx.$with("signed_up", {}).as(sql`
    update ${users} set account_state = 'signed_up',
      name = coalesce(${users.name}, ${name}),
      time_zone = ${signUpTimeZone(details)}
    from ${accountPart}
    where ${users.id} = ${accountPart}.id
      and ${users.accountState} = 'invited' and ${name}::text is not null
  `);
}

// Completes what a sign-in link leaves to do once it has signed the user in.
// Answers "missing", saving nothing, when the account is gone.
async function completeSignIn(
  user: UserId,
  details: SignUpDetails,
  isSignUp: boolean,
): Promise<"saved" | "missing"> {
  const saved = await writeTransaction("completeSignIn", async (tx) => {
    const account = tx
      .$with("account")
      .as(tx.select({ id: users.id }).from(users).where(eq(users.id, user)));
    const [row] = await tx
      .with(account, signUpPart(tx, "account", details))
      .select({ grimoires: accountGrimoireIds(user) })
      .from(account);
    return row;
  });
  if (saved === undefined) {
    return "missing";
  }
  if (isSignUp) {
    expireReads({ accounts: [user], grimoires: saved.grimoires });
  }
  return "saved";
}

export type { SignUpDetails };
export { completeSignIn, signUpName, signUpPart };
