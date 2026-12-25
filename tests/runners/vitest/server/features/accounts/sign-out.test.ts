import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  lapsed,
  sessionCookies,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  failStatements,
  statementsOf,
} from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { AppError } from "@/util/shared/app-error.ts";

// What altering a signature changes its start to.
const ALTERED = "AAAAAAAA";
const MANY_SESSIONS = 6;
const ANY = /./u;
const WRITE = /^\s*(?:with|delete|update|insert)\b/iu;

// The token and the signature of a session cookie, as Better Auth joins them.
function signedParts(
  cookie: { readonly value: string } | undefined,
): [string, string] {
  const [token = "", signature = ""] = (cookie?.value ?? "").split(".");
  return [token, signature];
}

describe("signing out", () => {
  test("sign out ends this session while another session remains usable", async () => {
    const user = await testUser();
    const cookies = await sessionCookies();
    await signIn(user);
    const otherSession = cookies.get(SESSION_COOKIE_NAME);
    await signIn(user);
    const thisSession = cookies.get(SESSION_COOKIE_NAME);

    await expectRedirect(signOutAction, SIGN_IN_PATH);

    expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
    await expect(currentUser()).resolves.toBeUndefined();

    requireTestCondition(
      thisSession !== undefined && otherSession !== undefined,
      "Missing sessions",
    );
    cookies.set(thisSession);

    await expect(currentUser()).resolves.toBeUndefined();

    cookies.set(otherSession);

    expect((await currentUser())?.id).toBe(user.id);
  });

  test("sign out everywhere invalidates old sessions only for the acting user", async () => {
    const [user, other] = await Promise.all([testUser(), testUser()]);
    const cookies = await sessionCookies();
    await signIn(other);
    const otherSession = cookies.get(SESSION_COOKIE_NAME);
    await signIn(user);
    const oldSession = cookies.get(SESSION_COOKIE_NAME);
    await expectRedirect(signOutEverywhereAction, SIGN_IN_PATH);

    expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();

    requireTestCondition(
      oldSession !== undefined && otherSession !== undefined,
      "Missing sessions",
    );
    cookies.set(oldSession);

    await expect(currentUser()).resolves.toBeUndefined();

    cookies.set(otherSession);

    expect((await currentUser())?.id).toBe(other.id);
  });

  test("sign out clears an expired session without needing a current user", async () => {
    const user = await testUser();
    await lapsed(user);
    const cookies = await sessionCookies();

    expect(cookies.get(SESSION_COOKIE_NAME)).toBeDefined();
    await expect(currentUser()).resolves.toBeUndefined();

    await expectRedirect(signOutAction, SIGN_IN_PATH);

    expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
  });

  // Better Auth signs the cookie's token, so no one can end a session whose
  // token they only guess or read.
  test.for([
    {
      cookie: "has a token signed for another session",
      forge: (token: string, _: string, otherSignature: string): string =>
        `${token}.${otherSignature}`,
    },
    {
      cookie: "has an altered signature",
      forge: (token: string, signature: string): string =>
        `${token}.${ALTERED}${signature.slice(ALTERED.length)}`,
    },
    {
      cookie: "has no signature",
      forge: (token: string): string => token,
    },
    {
      cookie: "is not a session's",
      forge: (): string => "nonsense",
    },
  ])(
    "a cookie that $cookie ends no session, and is cleared",
    async ({ forge }) => {
      const [user, other] = await Promise.all([testUser(), testUser()]);
      const cookies = await sessionCookies();
      await signIn(other);
      const [, otherSignature] = signedParts(cookies.get(SESSION_COOKIE_NAME));
      await signIn(user);
      const real = cookies.get(SESSION_COOKIE_NAME);
      requireTestCondition(real !== undefined, "Missing session");
      const [token, signature] = signedParts(real);
      cookies.set({ ...real, value: forge(token, signature, otherSignature) });

      await expect(currentUser()).resolves.toBeUndefined();

      await expectRedirect(signOutAction, SIGN_IN_PATH);

      expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();

      cookies.set(real);

      await expect(currentUser()).resolves.toStrictEqual(user);
    },
  );

  test("each sign-out sends the same statements, however many sessions there are", async () => {
    async function statementsWith(sessions: number): Promise<string[][]> {
      const user = await testUser();
      await Promise.all(Array.from({ length: sessions }, () => signIn(user)));
      const here = await statementsOf(() =>
        expectRedirect(signOutAction, SIGN_IN_PATH),
      );
      await signIn(user);
      const everywhere = await statementsOf(() =>
        expectRedirect(signOutEverywhereAction, SIGN_IN_PATH),
      );
      return [here, everywhere];
    }
    const withOne = await statementsWith(1);

    await expect(statementsWith(MANY_SESSIONS)).resolves.toStrictEqual(withOne);
  });

  test("a browser with no session signs out", async () => {
    await expectRedirect(signOutAction, SIGN_IN_PATH);
    await expect(currentUser()).resolves.toBeUndefined();
  });

  test("the cookie is cleared even when the database can't end the session", async () => {
    const user = await testUser();
    const cookies = await sessionCookies();
    await signIn(user);
    const session = cookies.get(SESSION_COOKIE_NAME);
    requireTestCondition(session !== undefined, "Missing session");
    const failing = failStatements(WRITE);
    try {
      await expectRedirect(signOutAction, SIGN_IN_PATH);

      expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();

      cookies.set(session);

      await expect(signOutEverywhereAction()).rejects.toThrow(AppError);
      expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
    } finally {
      failing.mockRestore();
    }
    cookies.set(session);

    await expect(currentUser()).resolves.toStrictEqual(user);
  });

  test("a session that can't be read or ended keeps its token out of the log", async () => {
    await signIn(await testUser());
    const cookies = await sessionCookies();
    const [token] = signedParts(cookies.get(SESSION_COOKIE_NAME));
    const log = spyOnErrorLog();
    const failing = failStatements(ANY);
    try {
      await expect(currentUser()).rejects.toThrow(AppError);

      expect(log).toHaveBeenCalledTimes(1);

      await expectRedirect(signOutAction, SIGN_IN_PATH);

      expect(log).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(log.mock.calls)).not.toContain(token);
    } finally {
      failing.mockRestore();
    }
  });
});
