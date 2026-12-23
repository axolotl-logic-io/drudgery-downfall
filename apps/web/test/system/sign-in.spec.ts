// Signing in by an emailed link, on this device or
// another, and what happens to a link that is late or used again. Another
// device is a browser from newDevice, which shares nothing with the test's.

import { expect } from "@playwright/test";
import { HOME_PATH, SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { emailSender } from "@/server/shared/email/email-message.ts";
import { emailsTo } from "../support/email/outbox-files.ts";
import { test } from "../support/playwright/fixtures.ts";
import { named } from "../support/stable/named.ts";
import { click, open } from "../support/stable/playwright.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox-test-kit.ts";
import { expireSignInLinksOf } from "./sign-in-clock-test-kit.ts";
import {
  askForSignInLink,
  continueSignIn,
  expectSignedInFor30Days,
  newSignInLink,
  signInByLink,
} from "./sign-in-pages-test-kit.ts";

test.describe("sign-in links", () => {
  test.describe("response headers", () => {
    test("the built site protects sign-in pages and link referrers", async ({
      request,
    }) => {
      const [signIn, link] = await Promise.all([
        request.get(SIGN_IN_PATH),
        request.get("/login/link"),
      ]);
      const headers = signIn.headers();
      const {
        "content-security-policy": policy,
        "x-frame-options": framing,
        "x-content-type-options": contentType,
        "referrer-policy": referrer,
      } = headers;
      const { "referrer-policy": linkReferrer } = link.headers();
      expect(policy).toContain("frame-ancestors 'none'");
      expect(policy).toContain("object-src 'none'");
      expect(policy).not.toContain("'unsafe-eval'");
      expect(framing).toBe("DENY");
      expect(contentType).toBe("nosniff");
      expect(referrer).toBe("same-origin");
      expect(linkReferrer).toBe("no-referrer");
    });
  });

  test("continuing from an emailed link on another device signs the user in there for 30 days", async ({
    account,
    newAddress,
    newDevice,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire();

    await test.step("she asks for a link, and an email holds it", async () => {
      await askForSignInLink(page, account.email);

      const [email] = await waitForEmailsTo(account.email, 1);
      expect(email?.from).toBe(emailSender());
    });

    const device = await newDevice();
    const phone = await device.newPage();
    const [email] = await emailsTo(account.email);
    const link = signInLinkIn(email);

    await test.step("opening the link alone signs no one in", async () => {
      await open(phone, link);

      await expect(phone.getByText(LINK_PAGE_COPY.intro)).toBeVisible();
      const cookies = await device.cookies();
      expect(cookies.map((cookie) => cookie.name)).not.toContain(
        SESSION_COOKIE_NAME,
      );
    });

    await test.step("continuing on another device signs her in there for 30 days", async () => {
      await click(phone.getByRole(...named("button", LINK_PAGE_COPY.continue)));

      await expect(phone).toHaveURL(HOME_PATH);
      await expectSignedInFor30Days(device);
      await open(phone, "/grimoires");
      // Exact: Continue also links to the grimoire, labelled with its name.
      await expect(
        phone.getByRole(...named("link", grimoire.name)),
      ).toBeVisible();
    });

    await test.step("an address with no account gets the same answer and a sign-up link", async () => {
      await askForSignInLink(page, newAddress);
      const [signupEmail] = await waitForEmailsTo(newAddress, 1);
      expect(() => signInLinkIn(signupEmail)).not.toThrow();
    });
  });

  test("a used link no longer works on another device, and the browser it signed in stays signed in", async ({
    account,
    newDevice,
    page,
  }) => {
    const link = await newSignInLink(page, account.email);
    await continueSignIn(page, link);

    await test.step("the used link says it no longer works on another device", async () => {
      const device = await newDevice();
      const phone = await device.newPage();

      await open(phone, link);

      await expect(phone.getByText(LINK_PAGE_COPY.expired)).toBeVisible();
      await expect(
        phone.getByRole(...named("button", LINK_PAGE_COPY.continue)),
      ).toHaveCount(0);
      const cookies = await device.cookies();
      expect(cookies.map((cookie) => cookie.name)).not.toContain(
        SESSION_COOKIE_NAME,
      );
    });

    await test.step("the first browser stays signed in", async () => {
      await open(page, "/grimoires");

      await expect(page).toHaveURL("/grimoires");
    });
  });

  test("an expired link signs no one in, even if it expires while its page is open, and a new link works", {
    tag: "@feedback-recovery",
  }, async ({ account, page }) => {
    const link = await newSignInLink(page, account.email);

    await test.step("a late link says it has expired, with a way to sign in", async () => {
      await expireSignInLinksOf(account.id);
      await open(page, link);

      await expect(page.getByText(LINK_PAGE_COPY.expired)).toBeVisible();
      await expect(
        page.getByRole(...named("button", LINK_PAGE_COPY.continue)),
      ).toHaveCount(0);
    });

    await test.step("she is still signed out", async () => {
      const signIn = signInPath("/grimoires");
      await open(page, "/grimoires", { destinationUrl: signIn });

      await expect(page).toHaveURL(signIn);
    });

    await test.step("a link that expires while its page is open says so on continuing", async () => {
      const fresh = await newSignInLink(page, account.email);
      await open(page, fresh);
      await expireSignInLinksOf(account.id);

      await click(page.getByRole(...named("button", LINK_PAGE_COPY.continue)));

      await expect(page.getByText(LINK_PAGE_COPY.expired)).toBeVisible();
    });

    await test.step("a new link from the sign-in page signs her in", async () => {
      await click(page.getByRole(...named("link", LINK_PAGE_COPY.signIn)));
      await expect(page).toHaveURL("/login");

      await signInByLink(page, account.email);

      await open(page, "/grimoires");
      await expect(page).toHaveURL("/grimoires");
    });
  });
});
