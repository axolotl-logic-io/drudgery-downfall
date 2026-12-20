// Accounts, stored in Postgres. A user is found by the email address they
// signed up with, stored normalized (normalizeEmail), so each address has
// one account however it is typed.
//
// An account is invited when a quest invitation created it, or an emailed
// link to an address with none just did, until its user completes sign-up by
// continuing from an emailed link with a name and a time zone
// (completeSignUp); every other account is signed up. Account state says
// nothing about which quest invitations the user has accepted.

import { and, eq, exists, type SQL, sql } from "drizzle-orm";
import { endSessionsAndLinksIn } from "@/server/auth/sessions.ts";
import {
  type Database,
  getDb,
  inTransaction,
} from "@/server/infrastructure/db/client.ts";
import { expireAccountReads } from "@/server/infrastructure/db/grimoire-read-cache.ts";
import { grimoireInvitations } from "@/server/infrastructure/db/tables/grimoire-members.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { toUser } from "@/server/reads/accounts/user-rows.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import { normalizeEmail } from "@/shared/domain/accounts/email.ts";
import { DEFAULT_TIME_ZONE } from "@/shared/domain/accounts/time-zone.ts";
import { checkUserName } from "@/shared/domain/accounts/user-name.ts";
import { parseUserId, type UserId } from "@/shared/domain/ids.ts";

// The name and time zone given at sign-up.
interface SignUpDetails {
  readonly name: string;
  readonly timeZone: string;
}

// A time zone name Postgres knows, for the time_zone column.
function postgresKnows(timeZone: string): SQL {
  return exists(
    sql`(select 1 from pg_timezone_names where name = ${timeZone})`,
  );
}

// The time zone to save at sign-up: the one given when Postgres knows it,
// or else UTC.
function signUpTimeZone(timeZone: string): SQL<string> {
  return sql<string>`coalesce((select name from pg_timezone_names where name = ${timeZone} limit 1), ${DEFAULT_TIME_ZONE})`;
}

// The account for the address, or undefined if it has none.
async function findUserByEmail(email: string): Promise<User | undefined> {
  // The operation's name has spaces, since Biome's noSecrets takes the
  // function's name in a string for a secret.
  const [row] = await withAppErrors("find user by email", () =>
    getDb()
      .select()
      .from(users)
      .where(eq(users.email, normalizeEmail(email))),
  );
  return toUser(row);
}

// Signs the user out everywhere: ends every session of theirs and the
// sign-in links sent to them, together.
async function endEverySession(id: UserId): Promise<void> {
  await withAppErrors("endEverySession", () =>
    inTransaction(async (tx) => {
      await endSessionsAndLinksIn(tx, id);
      // Their pending quest invitations stay pending, at the top of Quests, but their
      // emailed acceptance links, which sign in, stop working.
      await tx
        .update(grimoireInvitations)
        .set({ tokenHash: null, linkExpiresAt: null })
        .where(eq(grimoireInvitations.inviteeId, id));
    }),
  );
}

// Saves name as the owner's name, or clears it when name is undefined. The
// name must already be checked (checkUserName); the column's check refuses
// any other. An owner who no longer exists saves nothing.
async function saveUserName(
  owner: UserId,
  name: string | undefined,
): Promise<void> {
  await withAppErrors("saveUserName", () =>
    getDb()
      .update(users)
      .set({ name: name ?? null })
      .where(eq(users.id, owner)),
  );
  await expireAccountReads(owner);
}

// Saves the owner's time zone. Answers false, saving nothing, when Postgres
// doesn't know the name or the owner no longer exists.
async function saveTimeZone(owner: UserId, timeZone: string): Promise<boolean> {
  const saved = await withAppErrors("saveTimeZone", () =>
    getDb()
      .update(users)
      .set({ timeZone })
      .where(and(eq(users.id, owner), postgresKnows(timeZone)))
      .returning({ id: users.id }),
  );
  if (saved.length === 0) {
    return false;
  }
  await expireAccountReads(owner);
  return true;
}

// The id of the address's account, in tx, creating an invited account for
// an address that has none. An existing account, invited or signed up, is
// used as it is.
async function findOrInviteAccount(
  tx: Database,
  email: string,
): Promise<UserId> {
  const normalized = normalizeEmail(email);
  await tx
    .insert(users)
    .values({ email: normalized, accountState: "invited" })
    .onConflictDoNothing({ target: users.email });
  const [row] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalized));
  const id = parseUserId(row?.id ?? "");
  if (id === undefined) {
    throw new Error("An invited account was not saved");
  }
  return id;
}

// Completes sign-up for an invited account, in tx, and answers whether the
// account is now signed up. An invalid name leaves the invited account
// untouched. A signed-up account keeps its name and time zone.
async function completeSignUpIn(
  tx: Database,
  id: UserId,
  { name, timeZone }: SignUpDetails,
): Promise<boolean> {
  const [row] = await tx
    .select({ accountState: users.accountState })
    .from(users)
    .where(eq(users.id, id));
  if (row === undefined) {
    return false;
  }
  if (row.accountState !== "invited") {
    return true;
  }
  const checked = checkUserName(name);
  if (checked.kind !== "valid") {
    return false;
  }
  await tx
    .update(users)
    .set({
      accountState: "signed_up",
      name: sql`coalesce(${users.name}, ${checked.name})`,
      timeZone: signUpTimeZone(timeZone),
    })
    .where(and(eq(users.id, id), eq(users.accountState, "invited")));
  // Another request may have completed sign-up since the read; either way,
  // the account is signed up now.
  return true;
}

async function completeSignUp(
  id: UserId,
  details: SignUpDetails,
): Promise<boolean> {
  const completed = await withAppErrors("complete sign-up", () =>
    completeSignUpIn(getDb(), id, details),
  );
  if (completed) {
    await expireAccountReads(id);
  }
  return completed;
}

export type { SignUpDetails };
export {
  completeSignUp,
  completeSignUpIn,
  endEverySession,
  findOrInviteAccount,
  findUserByEmail,
  saveTimeZone,
  saveUserName,
  signUpTimeZone,
};
