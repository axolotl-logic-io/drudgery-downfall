// A sign-in link's lifetime, against the test database: the link
// requestSignInLink saves and emails works once, within 30 minutes of being
// sent, and then not.

import { describe, expect, test } from "vitest";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import { readSignInLink } from "@/server/db/features/accounts/sign-in-link-reads.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { SIGN_IN_LINK_PATH } from "@/shared/constants/routes.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { expectRedirect } from "../test-database/navigation-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  continueSignIn,
  emailedLoginToken,
} from "../test-database/sign-in-link-test-kit.ts";

const MS_PER_MINUTE = 60_000;
const LIFETIME_MINUTES = 30;
const LIFETIME_MS: number = LIFETIME_MINUTES * MS_PER_MINUTE;

describe("sign in links", () => {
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

  test("use_case_sign_in_link_reused: a sign-in link signs in once", async () => {
    const user = await testUser();
    const token = await emailedLoginToken(user);

    await continueSignIn(token);

    await expect(readSignInLink(token, new Date())).resolves.toBeUndefined();

    const form = new FormData();
    form.set("token", token);
    await expectRedirect(() => continueSignInAction(form), SIGN_IN_LINK_PATH);
  });

  test("signing in to an account with a Life keeps what its grimoires' readers have read", async () => {
    const user = await testUser();
    const { id } = await testData(user).quest("Fox den");
    await continueSignIn(await emailedLoginToken(user));
    const token = await emailedLoginToken(user);

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(user.id, id),
        () => continueSignIn(token),
      ),
    ).resolves.toBe(false);
  });
});
