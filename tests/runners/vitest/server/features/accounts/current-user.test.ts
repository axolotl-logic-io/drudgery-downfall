import { eq } from "drizzle-orm";
import { Client } from "pg";
import { describe, expect, test, vi } from "vitest";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  forgetSessionCookie,
  lapsed,
  sessionCookies,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { auth } from "@/server/features/accounts/better-auth.ts";
import {
  currentUser,
  requireUser,
} from "@/server/features/accounts/current-user.ts";
import {
  endEverySession,
  saveTimeZone,
  saveUserName,
} from "@/server/features/accounts/user-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";

describe("the signed-in user", () => {
  test("is the user the session names, until they sign out everywhere", async () => {
    const user = await testUser();
    await signIn(user);

    expect((await requireUser()).id).toBe(user.id);

    await endEverySession(user.id);

    await expect(currentUser()).resolves.toBeUndefined();
    await expect(
      expectRedirect(() => requireUser(), SIGN_IN_PATH),
    ).resolves.toBeUndefined();
  });

  test("has the role, name, account state and time zone of their row", async () => {
    const user = await testUser();
    await signIn(user);

    await expect(currentUser()).resolves.toStrictEqual({
      id: user.id,
      email: user.email,
      role: "user",
      name: undefined,
      accountState: "signed_up",
      timeZone: "UTC",
    });

    const changed = {
      role: "admin",
      name: "Mabel",
      accountState: "invited",
      timeZone: "America/Los_Angeles",
    } as const;
    await getDb().update(users).set(changed).where(eq(users.id, user.id));

    await expect(currentUser()).resolves.toStrictEqual({
      id: user.id,
      email: user.email,
      ...changed,
    });
  });

  // Without this, the page an action renders shows the user as they were
  // before it.
  test("is read again once they save a name or a time zone", async () => {
    const user = await testUser();
    await signIn(user);

    await expect(
      doesWriteExpireRead(currentUser, () => saveUserName(user.id, "Mabel")),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(currentUser, () =>
        saveTimeZone(user.id, "America/Los_Angeles"),
      ),
    ).resolves.toBe(true);
  });

  // Better Auth falls back to a query each for the session and its user when
  // it can't find the relation between them.
  test("is read with their session in one query", async () => {
    const user = await testUser();
    await signIn(user);
    const query = vi.spyOn(Client.prototype, "query");
    try {
      await expect(currentUser()).resolves.toHaveProperty("id", user.id);

      expect(query).toHaveBeenCalledTimes(1);
    } finally {
      query.mockRestore();
    }
  });

  test("is no one without a session, or once it expires, which ends it", async () => {
    const user = await testUser();

    await expect(currentUser()).resolves.toBeUndefined();

    await lapsed(user);

    await expect(currentUser()).resolves.toBeUndefined();
    await expect(
      getDb().select().from(sessions).where(eq(sessions.userId, user.id)),
    ).resolves.toStrictEqual([]);

    await signIn(user);
    forgetSessionCookie();

    await expect(currentUser()).resolves.toBeUndefined();
  });

  test.for([
    { role: "admin" },
    { accountState: "invited" },
    { timeZone: "Asia/Tokyo" },
  ])("cannot set %o through Better Auth", async (fields) => {
    const user = await testUser();
    await signIn(user);
    const headers = new Headers({
      cookie: (await sessionCookies()).toString(),
    });
    const body = { name: "Mabel", ...fields };

    await expect(
      (await auth()).api.updateUser({ body, headers }),
    ).rejects.toThrow("is not allowed to be set");
    await expect(currentUser()).resolves.toStrictEqual(user);
  });
});
