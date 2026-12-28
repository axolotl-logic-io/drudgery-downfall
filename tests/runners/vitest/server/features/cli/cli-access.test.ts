import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { withOwnDatabase } from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import {
  drudgery,
  signInToCli,
  withCliSite,
} from "#tests/runners/vitest/server/features/cli/cli-site-test-kit.ts";
import {
  askForExport,
  makeAdmin,
} from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import {
  forgetSessionCookie,
  requestWithSession,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { GET as readAccount } from "@/app/api/cli/account/route.ts";
import {
  type SignIn,
  saveSignIn,
} from "@/cli/drudgery/shared/saved-sign-in.ts";
import { accessToken } from "@/cli/drudgery/shared/sign-in-server.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { endEverySession } from "@/server/features/accounts/user-writes.ts";
import { deleteEndedCliTokens } from "@/server/features/cli/cli-cleanup-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  oauthAccessTokens,
  oauthRefreshTokens,
} from "@/server/shared/db/tables/oauth.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";
import {
  CLI_ACCOUNT_PATH,
  CLI_AUTH_PATH,
  CLI_TOKEN_PATH,
} from "@/shared/constants/cli.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";

withOwnDatabase("cli_access");
const site = withCliSite();

const SIGNED_OUT = {
  status: 1,
  stdout: "",
  stderr: "You aren't signed in. Run: drudgery login\n",
};

function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

// The next command has to replace the access token first.
async function endAccess(signedIn: SignIn): Promise<void> {
  await saveSignIn(site.origin(), { ...signedIn, accessEndsAtMs: 0 });
}

async function askAccount(token: string): Promise<number> {
  const response = await fetch(`${site.origin()}${CLI_ACCOUNT_PATH}`, {
    headers: bearer(token),
  });
  return response.status;
}

function postForm(body: string): Promise<Response> {
  return fetch(`${site.origin()}${CLI_TOKEN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
}

async function tokenCounts(user: UserId): Promise<readonly number[]> {
  const db = getDb();
  return [
    await db.$count(oauthAccessTokens, eq(oauthAccessTokens.userId, user)),
    await db.$count(oauthRefreshTokens, eq(oauthRefreshTokens.userId, user)),
  ];
}

describe("a CLI token", () => {
  test("opens only the CLI's own routes", async () => {
    const ada = await testUser();
    const token = (await signInToCli(site.origin(), ada)).accessToken;
    const sameOrigin = { "sec-fetch-site": "same-origin" };

    const signedIn = await askForExport("", sameOrigin);
    expect(signedIn.status).toBe(200);
    // An export that nobody reads would keep its database connection.
    await signedIn.text();
    forgetSessionCookie();
    await expect(
      askForExport("", { ...sameOrigin, ...bearer(token) }),
    ).resolves.toMatchObject({ status: 401 });
    await expect(askAccount(token)).resolves.toBe(200);
  });

  test("can't be replaced by the browser's session", async () => {
    await signIn(await testUser());
    const response = await readAccount(
      requestWithSession(`${site.origin()}${CLI_ACCOUNT_PATH}`),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toStrictEqual({
      problem: "signed-out",
    });
  });

  test("stops working when it ends", async () => {
    const ada = await testUser();
    const { accessToken: token } = await signInToCli(site.origin(), ada);
    await getDb()
      .update(oauthAccessTokens)
      .set({ expiresAt: new Date(0) });

    await expect(askAccount(token)).resolves.toBe(401);
    await expect(askAccount("unknown")).resolves.toBe(401);
  });
});

describe("the CLI's sign-in routes", () => {
  test.each([
    "sign-in/email",
    "sign-out",
    "oauth2/register",
    "oauth2/introspect",
    "device/approve",
    "constructor",
  ])("don't offer %s", async (path) => {
    const response = await fetch(`${site.origin()}${CLI_AUTH_PATH}/${path}`, {
      method: "POST",
      body: new URLSearchParams("client_id=drudgery-cli"),
    });

    expect(response.status).toBe(404);
  });

  test("refuse a parameter that is sent twice, and a long body", async () => {
    const twice = await postForm("client_id=drudgery-cli&client_id=other");
    const long = await postForm(`client_id=${"a".repeat(9000)}`);

    expect([twice.status, long.status]).toStrictEqual([400, 400]);
    await expect(twice.json()).resolves.toStrictEqual({
      error: "invalid_request",
    });
  });
});

describe(accessToken, () => {
  test("replaces a token that ends soon, once for all commands", async () => {
    const ada = await testUser();
    const first = await signInToCli(site.origin(), ada);
    await endAccess(first);
    const tokens = await Promise.all([
      accessToken(site.origin()),
      accessToken(site.origin()),
      accessToken(site.origin()),
    ]);

    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).not.toBe(first.accessToken);
    await expect(drudgery("whoami")).resolves.toMatchObject({
      status: 0,
      stdout: `${ada.email}\n`,
    });
  });

  test("ends the sign-in when a refresh token is used twice", async () => {
    const ada = await testUser();
    const first = await signInToCli(site.origin(), ada);
    await endAccess(first);
    const second = await accessToken(site.origin());
    await expect(askAccount(second)).resolves.toBe(200);

    await endAccess(first);
    await expect(drudgery("whoami")).resolves.toStrictEqual(SIGNED_OUT);
    await expect(askAccount(second)).resolves.toBe(401);
  });

  test("still works after the browser signs out", async () => {
    const ada = await testUser();
    const signedIn = await signInToCli(site.origin(), ada);
    await getDb().delete(sessions).where(eq(sessions.userId, ada.id));
    await endAccess(signedIn);

    await expect(drudgery("whoami")).resolves.toMatchObject({ status: 0 });
  });
});

describe("drudgery logout", () => {
  test("cancels the sign-in on the site and on this computer", async () => {
    const ada = await testUser();
    const signedIn = await signInToCli(site.origin(), ada);

    await expect(drudgery("logout")).resolves.toMatchObject({
      status: 0,
      stdout: "You're signed out.\n",
    });
    await expect(drudgery("whoami")).resolves.toStrictEqual(SIGNED_OUT);
    await expect(drudgery("logout")).resolves.toMatchObject({
      stdout: "You weren't signed in.\n",
    });
    await expect(askAccount(signedIn.accessToken)).resolves.toBe(401);

    await endAccess(signedIn);
    await expect(drudgery("whoami")).resolves.toStrictEqual(SIGNED_OUT);
  });
});

describe(endEverySession, () => {
  test("ends the account's CLI sign-ins, and nobody else's", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    const bens = await signInToCli(site.origin(), ben);
    await saveSignIn(site.origin(), undefined);
    const adas = await signInToCli(site.origin(), ada);
    await endEverySession(ada.id);

    await expect(askAccount(adas.accessToken)).resolves.toBe(401);
    await expect(askAccount(bens.accessToken)).resolves.toBe(200);
    await endAccess(adas);
    await expect(drudgery("whoami")).resolves.toStrictEqual(SIGNED_OUT);
  });
});

describe(deleteEndedCliTokens, () => {
  test("deletes only the tokens that ended", async () => {
    const ada = await testUser();
    await signInToCli(site.origin(), ada);
    await deleteEndedCliTokens(new Date());
    await expect(tokenCounts(ada.id)).resolves.toStrictEqual([1, 1]);
    await deleteEndedCliTokens(new Date(Date.now() + MS_PER_DAY));
    await expect(tokenCounts(ada.id)).resolves.toStrictEqual([0, 1]);
    await deleteEndedCliTokens(new Date(Date.now() + 31 * MS_PER_DAY));
    await expect(tokenCounts(ada.id)).resolves.toStrictEqual([0, 0]);
  });
});

describe("admin access", () => {
  test("ends as soon as the account stops being an admin", async () => {
    const ada = await testUser();
    await makeAdmin(ada.id);
    await signInToCli(site.origin(), ada);
    await expect(drudgery("whoami")).resolves.toMatchObject({
      stdout: `${ada.email}, admin\n`,
    });
    await expect(drudgery("analytics", "usage")).resolves.toMatchObject({
      status: 0,
    });

    await makeAdmin(ada.id, false);
    const refused = {
      status: 1,
      stdout: "",
      stderr: "Only admins can do this.\n",
    };
    await expect(drudgery("analytics", "usage")).resolves.toStrictEqual(
      refused,
    );
    await expect(drudgery("analytics", "health")).resolves.toStrictEqual(
      refused,
    );
    await expect(
      drudgery("analytics", "error", crypto.randomUUID()),
    ).resolves.toStrictEqual(refused);
  });

  test("needs a new sign-in after the account becomes an admin", async () => {
    const ada = await testUser();
    await signInToCli(site.origin(), ada);
    await expect(drudgery("analytics", "usage")).resolves.toStrictEqual({
      status: 1,
      stdout: "",
      stderr: "Only admins can do this.\n",
    });

    await makeAdmin(ada.id);
    await expect(drudgery("analytics", "usage")).resolves.toMatchObject({
      status: 1,
      stderr:
        "This sign-in came before this command did. To allow it, run: drudgery login\n",
    });
  });
});
