import { beforeEach, describe, expect, test, vi } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { testClientAddress } from "#tests/runners/vitest/server/shared/client-address-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/grimoire-members-test-kit.ts";
import {
  expectRedirect,
  redirectOf,
} from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  continueForm,
  emailedLoginToken,
} from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { failStatements } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import {
  accountOf,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import { endRateLimitWindowsFor } from "#tests/shared/test-database/rate-limit-test-kit.ts";
import {
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { HOME_PATH, SIGN_IN_LINK_PATH } from "@/shared/constants/routes.ts";

const IDLE = { kind: "idle" } as const;
const LONG = 500;
const LINK_REQUESTS_ALLOWED = 3;
const SAVE_LINK = /^insert into "verifications"/u;

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "#tests/runners/vitest/server/shared/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: sessionCookies,
    headers: (): Promise<Headers> => Promise.resolve(request.headers),
  };
});

const REFUSED_NAMES = [" ", `${MARKED}\nPines`, MARKED.repeat(LONG)];

describe("asking for a sign-in link", () => {
  beforeEach(() => {
    request.headers = new Headers({
      host: "localhost",
      "x-forwarded-for": testClientAddress(),
    });
  });

  async function ask(email: string): Promise<unknown> {
    const { kind } = await requestSignInLinkAction(IDLE, formOf({ email }));
    await afterTasksDone();
    return kind;
  }

  async function endLimits(): Promise<void> {
    await endRateLimitWindowsFor({
      clientKey: request.headers.get("x-forwarded-for") ?? "",
    });
  }

  test("counts the same with and without an account, and never names one", async () => {
    const user = await testUser();
    // Even the person's own signed-in browser doesn't name them.
    await signIn(user);
    try {
      for (const email of [user.email, testAddress()]) {
        // biome-ignore lint/performance/noAwaitInLoops: Each count follows the last request.
        const asked = await signedOutCount(
          "account.request-sign-in-link",
          "saved",
        );
        const sent = await signedOutCount(
          "account.send-sign-in-email",
          "saved",
        );

        await expect(ask(email)).resolves.toBe("sent");
        await expect(
          signedOutCount("account.request-sign-in-link", "saved"),
        ).resolves.toBeGreaterThan(asked);
        await expect(
          signedOutCount("account.send-sign-in-email", "saved"),
        ).resolves.toBeGreaterThan(sent);
      }
    } finally {
      await endLimits();
    }

    await expect(takeSavedActions(user)).resolves.toStrictEqual([]);
  });

  test("an address that isn't one, and too many requests, count as refused", async () => {
    const user = await testUser();
    const start = await signedOutCount(
      "account.request-sign-in-link",
      "refused",
    );

    await expect(ask(MARKED)).resolves.toBe("invalid");

    const afterInvalid = await signedOutCount(
      "account.request-sign-in-link",
      "refused",
    );

    expect(afterInvalid).toBeGreaterThan(start);

    try {
      for (let sent = 0; sent < LINK_REQUESTS_ALLOWED; sent += 1) {
        // biome-ignore lint/performance/noAwaitInLoops: The limit counts them in order.
        await ask(user.email);
      }

      await expect(ask(user.email)).resolves.toBe("sent");
    } finally {
      await endLimits();
    }

    await expect(
      signedOutCount("account.request-sign-in-link", "refused"),
    ).resolves.toBeGreaterThan(afterInvalid);
    await expect(takeSavedActions(user)).resolves.toStrictEqual([]);
  });

  test("an email that can't be sent counts as failed, after the answer", async () => {
    const user = await testUser();
    spyOnErrorLog();
    const before = await signedOutCount("account.send-sign-in-email", "failed");
    const failing = failStatements(SAVE_LINK);
    try {
      await expect(ask(user.email)).resolves.toBe("sent");
    } finally {
      failing.mockRestore();
      await endLimits();
    }

    await expect(
      signedOutCount("account.send-sign-in-email", "failed"),
    ).resolves.toBeGreaterThan(before);
    await expect(takeSavedActions(user)).resolves.toStrictEqual([]);
  });
});

describe("continuing from an emailed link", () => {
  test("names the account once it is signed in", async () => {
    const user = await testUser();
    const token = await emailedLoginToken(user.email);
    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      HOME_PATH,
    );

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.sign-in", "saved"),
    ]);
  });

  test("saves a new account's sign-up, and only counts its refused names", async () => {
    const email = testAddress();
    const token = await emailedLoginToken(email);
    const before = await signedOutCount("account.finish-signup", "refused");
    for (const name of REFUSED_NAMES) {
      // biome-ignore lint/performance/noAwaitInLoops: The same link is used again.
      await expect(
        continueSignInAction(continueForm(token, name)),
      ).resolves.toMatchObject({ kind: "invalid" });
    }

    await expect(
      signedOutCount("account.finish-signup", "refused"),
    ).resolves.toBeGreaterThanOrEqual(before + REFUSED_NAMES.length);

    await expectRedirect(
      () => continueSignInAction(continueForm(token, MARKED)),
      HOME_PATH,
    );

    await expect(
      takeSavedActions(await accountOf(email)),
    ).resolves.toStrictEqual([savedAction("account.finish-signup", "saved")]);
  });

  test("saves the grimoire that an invitation opened, for the invited person", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const token = await emailedInvitationToken(owner, first.id, user.email);
    await redirectOf(() => continueSignInAction(continueForm(token)));

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.sign-in", "saved", null, { grimoireId: first.id }),
    ]);
    await expect(takeSavedActions(owner)).resolves.toStrictEqual([]);
  });

  test("only counts an old link and a failure", async () => {
    const user = await testUser();
    const token = await emailedLoginToken(user.email);
    const refused = await signedOutCount("account.sign-in", "refused");
    await expectRedirect(
      () => continueSignInAction(continueForm("old")),
      SIGN_IN_LINK_PATH,
    );

    await expect(
      signedOutCount("account.sign-in", "refused"),
    ).resolves.toBeGreaterThan(refused);

    const failed = await signedOutCount("account.sign-in", "failed");
    spyOnErrorLog();
    await whileChangesFail(() =>
      expect(continueSignInAction(continueForm(token))).resolves.toMatchObject({
        kind: "error",
      }),
    );

    await expect(
      signedOutCount("account.sign-in", "failed"),
    ).resolves.toBeGreaterThan(failed);
    await expect(takeSavedActions(user)).resolves.toStrictEqual([]);
  });
});
