// Accounts, stored in Postgres. A user is found by the email address they
// signed up with, stored normalized (normalizeEmail), so each address has
// one account however it is typed.
//
// An account is invited when a grimoire invitation created it, or an emailed
// link to an address with none just did, until its user completes sign-up by
// continuing from an emailed link with a name and a time zone
// (src/server/features/accounts/sign-in-writes.ts); every other account is
// signed up. Account state says nothing about which grimoire invitations the
// user has accepted.

import { and, eq, exists, like, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { SIGN_IN_LINK_PREFIX } from "@/server/features/accounts/better-auth.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  accountGrimoireIds,
  expireAccountReads,
} from "@/server/shared/db/grimoire-read-cache.ts";
import { expireOwnRead } from "@/server/shared/db/read-cache.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { sessions, verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// A time zone name Postgres knows, for the time_zone column.
function postgresKnows(timeZone: string): SQL {
  return exists(
    sql`(select 1 from pg_timezone_names where name = ${timeZone})`,
  );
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
          and ${verifications.value}::jsonb ->> 'email' =
            (select ${users.email} from ${users} where ${users.id} = ${id})
      )
      update ${grimoireInvitations}
      set token_hash = null, link_expires_at = null
      where ${grimoireInvitations.inviteeId} = ${id}
    `),
  );
}

// Saves name as the owner's name, or clears it when name is undefined. The
// name must already be checked (checkUserName), because the column's check is
// a little looser. An owner who no longer exists saves nothing.
async function saveUserName(
  owner: UserId,
  name: string | undefined,
): Promise<void> {
  const [saved] = await withAppErrors("saveUserName", () =>
    getDb()
      .update(users)
      .set({ name: name ?? null })
      .where(eq(users.id, owner))
      .returning({ grimoires: accountGrimoireIds(owner) }),
  );
  expireAccountReads(owner, saved?.grimoires);
  expireOwnRead(owner, "user");
}

// Saves the owner's time zone. Answers "missing", saving nothing, when
// Postgres has no zone of that name or the owner no longer exists.
async function saveTimeZone(
  owner: UserId,
  timeZone: string,
): Promise<"saved" | "missing"> {
  const [saved] = await withAppErrors("saveTimeZone", () =>
    getDb()
      .update(users)
      .set({ timeZone })
      .where(and(eq(users.id, owner), postgresKnows(timeZone)))
      .returning({ grimoires: accountGrimoireIds(owner) }),
  );
  if (saved === undefined) {
    return "missing";
  }
  expireAccountReads(owner, saved.grimoires);
  expireOwnRead(owner, "user");
  return "saved";
}

export { endEverySession, saveTimeZone, saveUserName };
