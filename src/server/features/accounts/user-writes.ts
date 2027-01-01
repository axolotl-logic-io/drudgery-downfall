import { and, eq, isNotNull, like, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { LINK_EMAIL, SIGN_IN_LINK_PREFIX } from "@/server/features/accounts/better-auth.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountGrimoireIds } from "@/server/shared/db/grimoire-read-cache.ts";
import { ownedGrimoireIds } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import {
  deviceCodes,
  oauthAccessTokens,
  oauthRefreshTokens,
} from "@/server/shared/db/tables/oauth.ts";
import { sessions, verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

function knownTimeZone(timeZone: string): SQL {
  return sql`(select name from pg_timezone_names where name = ${timeZone} limit 1)`;
}

async function endEverySession(id: UserId): Promise<void> {
  await withAppErrors(
    "endEverySession",
    () =>
      getDb().execute(sql`
      with ended_sessions as (
        delete from ${sessions} where ${sessions.userId} = ${id}
      ),
      ended_links as (
        delete from ${verifications}
        where ${like(verifications.identifier, `${SIGN_IN_LINK_PREFIX}%`)}
          and ${LINK_EMAIL} =
            (select ${users.email} from ${users} where ${users.id} = ${id})
      ),
      ended_cli_access as (
        delete from ${oauthAccessTokens}
        where ${oauthAccessTokens.userId} = ${id}
      ),
      ended_cli_sign_ins as (
        delete from ${oauthRefreshTokens}
        where ${oauthRefreshTokens.userId} = ${id}
      ),
      ended_cli_codes as (
        delete from ${deviceCodes} where ${deviceCodes.userId} = ${id}
      )
      update ${grimoireInvitations}
      set token_hash = null, link_expires_at = null
      where ${grimoireInvitations.inviteeId} = ${id}
    `),
    id,
  );
}

async function saveUserName(owner: UserId, name: string): Promise<void> {
  const [saved] = await withAppErrors(
    "saveUserName",
    () =>
      getDb()
        .update(users)
        .set({ name })
        .where(eq(users.id, owner))
        .returning({ grimoires: accountGrimoireIds(owner) }),
    owner,
  );
  expireReads({ accounts: [owner], grimoires: saved?.grimoires ?? [], users: [owner] });
}

function saveTimeZone(owner: UserId, timeZone: string): Promise<WriteResult> {
  const grimoires: GrimoireId[] = [];
  const changed = { accounts: [owner], grimoires, users: [owner] };
  return saveChange(
    { name: "saveTimeZone", user: owner, changed },
    async (tx): Promise<WriteResult> => {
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
      const [saved] = await tx
        .update(users)
        .set({ timeZone })
        .where(and(eq(users.id, owner), isNotNull(knownTimeZone(timeZone))))
        .returning({ grimoires: accountGrimoireIds(owner) });
      if (saved === undefined) {
        return { kind: "missing" };
      }
      grimoires.push(...saved.grimoires);
      return { kind: "saved" };
    },
  );
}

export { endEverySession, knownTimeZone, saveTimeZone, saveUserName };
