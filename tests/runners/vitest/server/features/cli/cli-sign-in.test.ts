import { readFile, stat } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { withOwnDatabase } from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import {
  answerInBrowser,
  drudgery,
  openInBrowser,
  savedSignInFile,
  signInThrough,
  signInToCli,
  withCliSite,
} from "#tests/runners/vitest/server/features/cli/cli-site-test-kit.ts";
import { makeAdmin } from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import {
  savedAction,
  takeSavedActions,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { answerCliAction, approveDeviceAction } from "@/actions/features/accounts/cli-actions.ts";
import { signInWithBrowser, signInWithCode } from "@/cli/drudgery/features/accounts/sign-in.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readCliPermissions } from "@/server/features/cli/cli-approval-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { oauthAccessTokens, oauthRefreshTokens } from "@/server/shared/db/tables/oauth.ts";
import {
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_CODE_FIELD,
  CLI_REQUEST_FIELD,
} from "@/shared/constants/cli.ts";

withOwnDatabase("cli_sign_in");
const site = withCliSite();

const ANY_ACCESS = 0o077;

async function savedScopes(user: UserId): Promise<readonly string[][]> {
  const rows = await getDb()
    .select({ scopes: oauthAccessTokens.scopes })
    .from(oauthAccessTokens)
    .where(eq(oauthAccessTokens.userId, user));
  return rows.map(({ scopes }) => scopes);
}

describe(signInWithBrowser, () => {
  test("signs in the account that approves it in the browser", async () => {
    const ada = await testUser();
    const { accessToken, refreshToken } = await signInToCli(site.origin(), ada);

    await expect(drudgery("whoami")).resolves.toStrictEqual({
      status: 0,
      stdout: `${ada.email}\n`,
      stderr: "",
    });
    await expect(takeSavedActions(ada)).resolves.toStrictEqual([
      savedAction("cli.approve", "saved"),
    ]);

    const saved = JSON.stringify([
      await getDb().select().from(oauthAccessTokens),
      await getDb().select().from(oauthRefreshTokens),
    ]);
    expect(saved).toContain(ada.id);
    expect(saved).not.toContain(accessToken);
    expect(saved).not.toContain(refreshToken);

    const file = savedSignInFile();
    await expect(readFile(file, "utf8")).resolves.toContain(refreshToken);
    expect((await stat(file)).mode & ANY_ACCESS).toBe(0);
  });

  test("keeps the request while the person signs in first", async () => {
    const ada = await testUser();
    const signedIn = signInThrough(site.origin(), async (address) => {
      await openInBrowser(address);
      await signIn(ada);
      await answerInBrowser(address);
    });

    await expect(signedIn).resolves.toMatchObject({
      accessToken: expect.any(String),
    });
  });

  test("asks again each time, and stops when the person cancels", async () => {
    const ada = await testUser();
    await signInToCli(site.origin(), ada);
    const canceled = signInThrough(site.origin(), (address) => answerInBrowser(address, "decline"));

    await expect(canceled).rejects.toThrow("You canceled the sign-in.");
    await expect(takeSavedActions(ada)).resolves.toContainEqual(
      savedAction("cli.approve", "refused", "declined"),
    );
  });

  test("gives only admins the permission to read every account", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await makeAdmin(ada.id);

    await signInToCli(site.origin(), ben);
    await expect(savedScopes(ben.id)).resolves.toStrictEqual([
      ["offline_access", "analytics:read", "feedback:read"],
    ]);

    await signInToCli(site.origin(), ada);
    await expect(savedScopes(ada.id)).resolves.toStrictEqual([
      [
        "offline_access",
        "analytics:read",
        "analytics:read-all",
        "feedback:read",
        "feedback:read-all",
      ],
    ]);
    // The second sign-in replaced the first one, so the site canceled that.
    await expect(savedScopes(ben.id)).resolves.toStrictEqual([]);
  });

  test("refuses an answer to a request that was changed", async () => {
    const ada = await testUser();
    const next = t.markup("cli.nothingWaitingNext", { command: (chunks) => chunks });
    await signIn(ada);

    await expect(
      answerCliAction(
        { kind: "idle" },
        formOf({
          [CLI_REQUEST_FIELD]: "client_id=drudgery-cli&scope=analytics:read&exp=9999999999&sig=x",
          [CLI_ANSWER_FIELD]: CLI_ANSWERS.approve,
        }),
      ),
    ).resolves.toMatchObject({
      kind: "problem",
      text: `${t("cli.nothingWaiting")} ${next}`,
    });
    await expect(takeSavedActions(ada)).resolves.toStrictEqual([
      savedAction("cli.approve", "refused", "expired-link"),
    ]);
  });
});

describe(signInWithCode, () => {
  test("signs in the account that enters the code", async () => {
    const ada = await testUser();
    await signIn(ada);
    const shown = Promise.withResolvers<string>();
    const [signedIn, answer] = await Promise.all([
      signInWithCode(site.origin(), (_: string, code = "") => {
        shown.resolve(code);
      }),
      shown.promise.then((code: string) =>
        approveDeviceAction(
          { kind: "idle" },
          formOf({
            [CLI_CODE_FIELD]: ` ${code.slice(0, 4)}-${code.slice(4).toLowerCase()} `,
          }),
        ),
      ),
    ]);

    expect(answer).toStrictEqual({ kind: "saved" });
    expect(signedIn).toMatchObject({ refreshToken: expect.any(String) });
    const [row] = await getDb().select().from(oauthAccessTokens);
    expect(row).toMatchObject({
      userId: ada.id,
      scopes: ["offline_access", "analytics:read", "feedback:read"],
    });
  });

  test("refuses unknown codes, and limits how many someone can try", async () => {
    const ada = await testUser();
    await signIn(ada);
    const attempts = Array.from({ length: 11 }, () => ({
      form: formOf({ [CLI_CODE_FIELD]: "ABCDEFGH" }),
    }));
    const answers: unknown[] = [];
    for (const { form } of attempts) {
      answers.push(await approveDeviceAction({ kind: "idle" }, form));
    }

    expect(answers[0]).toMatchObject({ kind: "problem", field: CLI_CODE_FIELD });
    expect(answers.at(-1)).toMatchObject({ kind: "problem" });
    await expect(getDb().select().from(oauthAccessTokens)).resolves.toStrictEqual([]);
  });
});

describe(readCliPermissions, () => {
  test("lists the permissions to read every account only for admins", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await makeAdmin(ada.id);

    await expect(readCliPermissions(ben.id)).resolves.toStrictEqual([
      "analytics:read",
      "feedback:read",
    ]);
    await expect(readCliPermissions(ada.id)).resolves.toStrictEqual([
      "analytics:read",
      "analytics:read-all",
      "feedback:read",
      "feedback:read-all",
    ]);
  });
});
