// A sign-in link's lifetime, against the test database: the link
// requestSignInLink saves and emails works once, within 30 minutes of being
// sent, and then not.

import { describe, expect, test } from "vitest";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  continueForm,
  continueSignIn,
  emailedLoginToken,
} from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import { SIGN_IN_LINK_PATH } from "@/constants/shared/routes.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";

const LIFETIME_MS: number = SIGN_IN_LINK_MINUTES * MS_PER_MINUTE;

describe("sign-in links", () => {
  test("a sign-in link works for 30 minutes after it is sent, and then not", async () => {
    const user = await testUser();
    const before = Date.now();
    const token = await emailedLoginToken(user);
    const after = Date.now();

    await expect(
      readSignInLink(token, new Date(before + LIFETIME_MS - 1)),
    ).resolves.toStrictEqual({ needsName: false });
    await expect(
      readSignInLink(token, new Date(after + LIFETIME_MS)),
    ).resolves.toBeUndefined();
  });

  test("a link's page sends as many queries for an address without an account as for one with an account", async () => {
    const user = await testUser();
    async function countFor(email: string): Promise<number> {
      const token = await emailedLoginToken({ ...user, email });
      const statements = await statementsOf(async () => {
        await expect(readSignInLink(token, new Date())).resolves.toStrictEqual({
          needsName: email !== user.email,
        });
      });
      return statements.length;
    }

    const counts = [
      await countFor(user.email),
      await countFor(`new-${user.email}`),
    ];

    expect(counts).toStrictEqual([1, 1]);
  });

  test("a sign-in link signs in once", async () => {
    const user = await testUser();
    const token = await emailedLoginToken(user);

    await continueSignIn(token);

    await expect(readSignInLink(token, new Date())).resolves.toBeUndefined();

    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      SIGN_IN_LINK_PATH,
    );
  });

  test("signing in keeps what the account's grimoires' readers have read", async () => {
    const user = await testUser();
    const { id } = await testData(user).grimoire("Fox den");
    const token = await emailedLoginToken(user);

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(user.id, id),
        () => continueSignIn(token),
      ),
    ).resolves.toBe(false);
  });
});
