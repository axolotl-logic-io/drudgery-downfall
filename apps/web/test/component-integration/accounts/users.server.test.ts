// Users against the test database: which rows the reads find, and
// what ending every session leaves.

import { describe, expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import { auth } from "@/server/auth/better-auth.ts";
import { newSessionCookie } from "@/server/auth/sessions.ts";
import { readSignInLink } from "@/server/db/features/accounts/sign-in-link-reads.ts";
import { findUserByEmail } from "@/server/db/features/accounts/users-reads.ts";
import { endEverySession } from "@/server/db/features/accounts/users-writes.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { emailedLoginToken } from "../test-database/sign-in-link-test-kit.ts";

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
