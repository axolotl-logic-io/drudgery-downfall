import { expect } from "@playwright/test";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LINK_PAGE_COPY, LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { test } from "../support/playwright/fixtures.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open } from "../support/stable/playwright.ts";
import { findUserByEmail } from "../support/test-database/user-test-kit.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox-test-kit.ts";
import {
  continueSignIn,
  expectSignedInFor30Days,
  formStatus,
} from "./sign-in-pages-test-kit.ts";

test.describe("account sign-up", () => {
  test("continuing from the emailed link, not opening it, creates the account and signs the new user in for 30 days", async ({
    context,
    newAddress,
    page,
  }) => {
    await open(page, "/login");

    await fill(
      page.getByRole(...named("textbox", LOGIN_COPY.emailLabel)),
      newAddress,
    );
    await click(page.getByRole(...named("button", LOGIN_COPY.send)));
    await expect(formStatus(page)).toHaveText(LOGIN_COPY.checkEmail);
    const [email] = await waitForEmailsTo(newAddress, 1);
    await open(page, signInLinkIn(email));
    await expect(
      page.getByRole(...named("button", LINK_PAGE_COPY.continue)),
    ).toBeVisible();
    expect(await findUserByEmail(newAddress)).toBeUndefined();
    expect(
      (await context.cookies()).find(
        (cookie) => cookie.name === SESSION_COOKIE_NAME,
      ),
    ).toBeUndefined();
    await fill(
      page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel)),
      "Mabel",
    );
    await click(page.getByRole(...named("button", LINK_PAGE_COPY.continue)));
    await expect(page).toHaveURL(HOME_PATH);
    expect((await findUserByEmail(newAddress))?.role).toBe("user");
    expect((await findUserByEmail(newAddress))?.name).toBe("Mabel");
    await expectSignedInFor30Days(context);
  });

  test("signing up with an existing account's email signs in to that account and leaves it unchanged", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire();
    const before = await findUserByEmail(account.email);
    await open(page, "/signup");
    await fill(
      page.getByRole(...named("textbox", LOGIN_COPY.emailLabel)),
      account.email.toUpperCase(),
    );
    await click(page.getByRole(...named("button", LOGIN_COPY.send)));
    await expect(formStatus(page)).toHaveText(LOGIN_COPY.checkEmail);
    const [email] = await waitForEmailsTo(account.email, 1);
    await continueSignIn(page, signInLinkIn(email));
    await open(page, "/grimoires");
    await expect(page.getByRole(...named("link", grimoire.name))).toBeVisible();
    expect(await findUserByEmail(account.email)).toStrictEqual(before);
  });
});
