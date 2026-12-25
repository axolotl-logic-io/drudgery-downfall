// Users against the test database: which rows the reads find, and
// what ending every session leaves.

import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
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
import {
  auth,
  SIGN_IN_LINK_PREFIX,
} from "@/server/features/accounts/better-auth.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import {
  endEverySession,
  saveTimeZone,
  saveUserName,
} from "@/server/features/accounts/user-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";

// Starts a session for user, and gives a way to read whose it is later.
async function startSession(user: User): Promise<() => Promise<string>> {
  const cookie = await newSessionCookie(user.id);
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

  test("endEverySession passes over a stored link it can't read", async () => {
    const user = await testUser();
    const session = await startSession(user);
    const identifier = `${SIGN_IN_LINK_PREFIX}${crypto.randomUUID()}`;
    await getDb()
      .insert(verifications)
      .values({ identifier, value: "not JSON", expiresAt: new Date() });
    try {
      await endEverySession(user.id);

      await expect(session()).resolves.toBe("none");
    } finally {
      await getDb()
        .delete(verifications)
        .where(eq(verifications.identifier, identifier));
    }
  });

  test("a new session's cookie keeps every attribute the library gives it", async () => {
    const user = await testUser();
    const started = vi.spyOn(auth().api, "startSession");
    function start(setCookie: string): Promise<unknown> {
      const answer = {
        started: true,
        headers: new Headers({ "set-cookie": setCookie }),
      };
      started.mockResolvedValueOnce(answer);
      return newSessionCookie(user.id);
    }
    try {
      await expect(
        start(
          `${SESSION_COOKIE_NAME}=token; Domain=example.com; Path=/; Partitioned; Secure`,
        ),
      ).resolves.toMatchObject({
        name: SESSION_COOKIE_NAME,
        value: "token",
        domain: "example.com",
        path: "/",
        partitioned: true,
        secure: true,
      });
      await expect(start("other=1")).rejects.toThrow("no session cookie");
    } finally {
      started.mockRestore();
    }
  });
});
