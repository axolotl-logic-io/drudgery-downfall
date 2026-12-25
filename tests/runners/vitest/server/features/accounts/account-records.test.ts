// Users against the test database: which rows the reads find, and
// what ending every session leaves.

import { describe, expect, test } from "vitest";
import { tagsExpiredBy } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { emailedLoginToken } from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import {
  addInvitee,
  addMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  findUserByEmail,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { auth } from "@/server/features/accounts/better-auth.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import {
  endEverySession,
  saveTimeZone,
  saveUserName,
} from "@/server/features/accounts/user-writes.ts";

// Starts a session for user, and gives a way to read whose it is later.
async function startSession(user: User): Promise<() => Promise<string>> {
  const cookie = await newSessionCookie(user.id);
  if (cookie === undefined) {
    throw new Error("Better Auth started no session");
  }
  const headers = new Headers({ cookie: `${cookie.name}=${cookie.value}` });
  return async (): Promise<string> =>
    (await (await auth()).api.getSession({ headers }))?.user.id ?? "none";
}

describe("users", () => {
  test("an account is found by its address in any case, with spaces around", async () => {
    const user = await testUser();

    expect((await findUserByEmail(` ${user.email.toUpperCase()}\n`))?.id).toBe(
      user.id,
    );
  });

  test("a name takes one statement and a time zone two, however many grimoires show them", async () => {
    const [user, other] = [await testUser(), await testUser()];
    const alone = [
      await statementsOf(() => saveUserName(user.id, "Mabel")),
      await statementsOf(() => saveTimeZone(user.id, "America/Chicago")),
    ];
    const { id: own } = await testData(user).grimoire();
    const { id: joined } = await testData(other).grimoire();
    const { id: pending } = await testData(other).grimoire();
    await addMember(other, joined, user);
    await addInvitee(other, pending, user);

    expect(alone.map(({ length }) => length)).toStrictEqual([1, 2]);
    await expect(
      statementsOf(() => saveUserName(user.id, "Mabel")),
    ).resolves.toHaveLength(1);
    await expect(
      statementsOf(() => saveTimeZone(user.id, "America/Chicago")),
    ).resolves.toHaveLength(2);

    const affected = new Set([
      `account:${user.id}`,
      `user:${user.id}`,
      `grimoire:${own}`,
      `grimoire:${joined}`,
      `grimoire:${pending}`,
      "wide-grimoire-reads",
    ]);

    await expect(
      tagsExpiredBy(() => saveUserName(user.id, "Dipper")),
    ).resolves.toStrictEqual(affected);
    await expect(
      tagsExpiredBy(() => saveTimeZone(user.id, "UTC")),
    ).resolves.toStrictEqual(affected);
    await expect(
      tagsExpiredBy(() => saveTimeZone(user.id, "Mars/Olympus_Mons")),
    ).resolves.toStrictEqual(new Set());
  });

  test("endEverySession ends the user's sessions and sign-in links, and no one else's", async () => {
    const [user, other] = [await testUser(), await testUser()];
    const [session, otherSession] = [
      await startSession(user),
      await startSession(other),
    ];
    const token = await emailedLoginToken(user);
    const otherToken = await emailedLoginToken(other);

    await endEverySession(user.id);

    await expect(session()).resolves.toBe("none");
    await expect(readSignInLink(token, new Date())).resolves.toBeUndefined();
    await expect(otherSession()).resolves.toBe(other.id);
    await expect(readSignInLink(otherToken, new Date())).resolves.toStrictEqual(
      { needsName: false },
    );
  });
});
