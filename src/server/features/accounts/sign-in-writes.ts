import { eq, type SQL, sql } from "drizzle-orm";
import type { WithSubquery } from "drizzle-orm/subquery";
import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import type { UserNameCheck } from "@/domain/features/accounts/user-name.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  LINK_EMAIL,
  signInLinkIdentifier,
} from "@/server/features/accounts/better-auth.ts";
import { isUnexpiredLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import { knownTimeZone } from "@/server/features/accounts/user-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { accountGrimoireIds } from "@/server/shared/db/grimoire-read-cache.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface SignUpDetails {
  readonly name: UserNameCheck;
  readonly timeZone: string;
}

function signUpName({ name }: SignUpDetails): string | null {
  return name.kind === "valid" ? name.name : null;
}

function signUpTimeZone({ timeZone }: SignUpDetails): SQL {
  return sql`coalesce(${knownTimeZone(timeZone)}, ${DEFAULT_TIME_ZONE})`;
}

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

async function signUpWithLink(
  token: string,
  details: SignUpDetails,
  now: Date,
): Promise<void> {
  const link = isUnexpiredLink(signInLinkIdentifier(token), now);
  const saved = await writeTransaction("signUp", async (tx) => {
    const { rows } = await tx.execute<{ id: UserId }>(sql`
      insert into ${users} (email, name, time_zone)
      select ${LINK_EMAIL}, ${signUpName(details)}, ${signUpTimeZone(details)}
      from ${verifications} where ${link}
      on conflict (email) do update set account_state = excluded.account_state,
        name = coalesce(${users.name}, excluded.name),
        time_zone = excluded.time_zone
      where ${users.accountState} = 'invited'
      returning id
    `);
    const [account] = rows;
    if (account === undefined) {
      return [];
    }
    return await tx
      .select({ user: users.id, grimoires: accountGrimoireIds(account.id) })
      .from(users)
      .where(eq(users.id, account.id));
  });
  for (const { user, grimoires } of saved) {
    expireReads({ accounts: [user], grimoires });
  }
}

export type { SignUpDetails };
export { signUpName, signUpPart, signUpWithLink };
