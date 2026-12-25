// Accounts, stored in Postgres. A user is found by the email address they
// signed up with, stored normalized (normalizeEmail), so each address has
// one account however it is typed.
//
// An account is invited when a grimoire invitation created it, until its user
// completes sign-up by continuing from an emailed link with a name and a time zone
// (src/server/features/accounts/sign-in-writes.ts); every other account is
// signed up. Account state says nothing about which grimoire invitations the
// user has accepted.

import { and, eq, isNotNull, like, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  LINK_EMAIL,
  SIGN_IN_LINK_PREFIX,
} from "@/server/features/accounts/better-auth.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountGrimoireIds } from "@/server/shared/db/grimoire-read-cache.ts";
import { ownedGrimoireIds } from "@/server/shared/db/owner-scope.ts";
import { expireOwnRead, expireReads } from "@/server/shared/db/read-cache.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { sessions, verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// The time zone when Postgres knows it, for the time_zone column, or null.
function knownTimeZone(timeZone: string): SQL {
  return sql`(select name from pg_timezone_names where name = ${timeZone} limit 1)`;
}

// Signs the user out everywhere, in one statement: ends every session of
// theirs, so their browsers' cookies sign no one in, and deletes the sign-in
// links sent to them. Their pending grimoire invitations stay pending, at
// the top of Grimoires, but their emailed acceptance links, which sign in, stop
// working.
async function endEverySession(id: UserId): Promise<void> {
  await withAppErrors("endEverySession", () =>
    getDb().execute(sql`
      with ended_sessions as (
        delete from ${sessions} where ${sessions.userId} = ${id}
      ),
      ended_links as (
        delete from ${verifications}
        where ${like(verifications.identifier, `${SIGN_IN_LINK_PREFIX}%`)}
          and ${LINK_EMAIL} =
            (select ${users.email} from ${users} where ${users.id} = ${id})
      )
      update ${grimoireInvitations}
      set token_hash = null, link_expires_at = null
      where ${grimoireInvitations.inviteeId} = ${id}
    `),
  );
}

// Saves name as the signed-in user's own name. The name must already be checked
// (checkUserName), because the column's check is a little looser.
async function saveUserName(owner: UserId, name: string): Promise<void> {
  const [saved] = await withAppErrors("saveUserName", () =>
    getDb()
      .update(users)
      .set({ name })
      .where(eq(users.id, owner))
      .returning({ grimoires: accountGrimoireIds(owner) }),
  );
  expireReads({ accounts: [owner], grimoires: saved?.grimoires ?? [] });
  expireOwnRead(owner, "user");
}

// Saves the signed-in user's own time zone. Answers "missing", saving nothing,
// when Postgres has no zone of that name. A time zone moves the midnights of the
// user and of everyone in the grimoires they own.
async function saveTimeZone(
  owner: UserId,
  timeZone: string,
): Promise<"saved" | "missing"> {
  const [saved] = await writeTransaction("saveTimeZone", async (tx) => {
    const [account] = await tx
      .select({
        fighters: unsavedFighters(sql`
          select ${owner}::uuid
          union all
          select user_id from grimoire_members
          where grimoire_id in ${ownedGrimoireIds(owner)}
        `),
      })
      .from(users)
      .where(eq(users.id, owner))
      .for("no key update");
    await saveEndedFights(tx, account?.fighters ?? []);
    return await tx
      .update(users)
      .set({ timeZone })
      .where(and(eq(users.id, owner), isNotNull(knownTimeZone(timeZone))))
      .returning({ grimoires: accountGrimoireIds(owner) });
  });
  if (saved === undefined) {
    return "missing";
  }
  expireReads({ accounts: [owner], grimoires: saved.grimoires });
  expireOwnRead(owner, "user");
  return "saved";
}

export { endEverySession, knownTimeZone, saveTimeZone, saveUserName };
