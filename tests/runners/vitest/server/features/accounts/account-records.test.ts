// Users against the test database: what saving a name or a time zone expires,
// what ending every session leaves, and the cookie of a new session.

import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import {
  doesWriteExpireRead,
  tagsExpiredBy,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { emailedLoginToken } from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import {
  addInvitee,
  addMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { UserId } from "@/domain/shared/ids.ts";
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
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";

// Starts a session for user, and gives a way to read whose it is later.
async function startSession(user: User): Promise<() => Promise<string>> {
  const cookie = await newSessionCookie(user.id);
  const headers = new Headers({ cookie: `${cookie.name}=${cookie.value}` });
  return async (): Promise<string> =>
    (await (await auth()).api.getSession({ headers }))?.user.id ?? "none";
}

// Grimoires that show the user to other: one of the user's own, one of other's
// that the user joined, and one they are invited to.
async function grimoiresShowing(
  user: User,
  other: User,
): Promise<{
  readonly own: Grimoire;
  readonly joined: Grimoire;
  readonly pending: Grimoire;
}> {
  const own = await testData(user).grimoire();
  const joined = await testData(other).grimoire();
  const pending = await testData(other).grimoire();
  await addMember(user, own.id, other);
  await addMember(other, joined.id, user);
  await addInvitee(other, pending.id, user);
  return { own, joined, pending };
}

describe.for([
  {
    field: "name",
    save: (user: UserId): Promise<unknown> => saveUserName(user, "Mabel"),
  },
  {
    field: "time zone",
    save: (user: UserId): Promise<unknown> =>
      saveTimeZone(user, "America/Chicago"),
  },
])("saving a $field", ({ save }) => {
  test("takes as many statements however many grimoires show it", async () => {
    const [user, other] = [await testUser(), await testUser()];
    const alone = await statementsOf(() => save(user.id));
    await grimoiresShowing(user, other);

    await expect(statementsOf(() => save(user.id))).resolves.toStrictEqual(
      alone,
    );
  });

  test("expires the reads of the account and of each grimoire that shows it, and no other", async () => {
    const [user, other] = [await testUser(), await testUser()];
    const { own, joined, pending } = await grimoiresShowing(user, other);
    const unrelated = await testData(other).grimoire();
    function doesExpire(read: () => Promise<unknown>): Promise<boolean> {
      return doesWriteExpireRead(read, () => save(user.id));
    }
    function doesExpireFor({ id }: Grimoire): Promise<boolean> {
      return doesExpire(() => getGrimoire(other.id, id));
    }

    await expect(doesExpire(() => readCurrentTimer(user.id))).resolves.toBe(
      true,
    );
    await expect(doesExpireFor(own)).resolves.toBe(true);
    await expect(doesExpireFor(joined)).resolves.toBe(true);
    await expect(doesExpireFor(pending)).resolves.toBe(true);
    await expect(doesExpireFor(unrelated)).resolves.toBe(false);
  });
});

describe("users", () => {
  test("a time zone that Postgres doesn't know expires nothing", async () => {
    const user = await testUser();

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
    const token = await emailedLoginToken(user.email);
    const otherToken = await emailedLoginToken(other.email);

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
