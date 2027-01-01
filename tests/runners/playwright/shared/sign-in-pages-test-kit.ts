import { type BrowserContext, expect, type Page } from "@playwright/test";
import { click, fill, open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { SIGN_IN_LINK_MINUTES } from "@/shared/constants/accounts.ts";
import { MS_PER_SECOND, SECONDS_PER_DAY } from "@/shared/constants/time.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox-test-kit.ts";

const SESSION_DAYS = 30;
const EXPIRY_SLACK_SECONDS = 120;

async function expectSignInLinkSent(page: Page): Promise<void> {
  const sent = t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES });
  await expect(page.getByRole("main").getByRole("status").filter({ hasText: sent })).toHaveText(
    sent,
  );
}

async function askForSignInLink(page: Page, address: string): Promise<void> {
  await open(page, "/login");
  await fill(page.getByRole(...named("textbox", t("login.emailLabel"))), address);
  await click(page.getByRole(...named("button", t("login.send"))));
  await expectSignInLinkSent(page);
}

async function newSignInLink(page: Page, address: string): Promise<string> {
  const sentBefore = (await emailsTo(address)).length;
  await askForSignInLink(page, address);
  const emails = await waitForEmailsTo(address, sentBefore + 1);
  return signInLinkIn(emails[sentBefore]);
}

async function expectSignedInFor30Days(context: BrowserContext): Promise<void> {
  const session = (await context.cookies()).find((cookie) => cookie.name === SESSION_COOKIE_NAME);
  const thirtyDaysOn = Date.now() / MS_PER_SECOND + SESSION_DAYS * SECONDS_PER_DAY;
  expect(session?.secure).toBe(true);
  expect(session?.expires).toBeGreaterThan(thirtyDaysOn - EXPIRY_SLACK_SECONDS);
  expect(session?.expires).toBeLessThan(thirtyDaysOn + EXPIRY_SLACK_SECONDS);
}

export { expectSignedInFor30Days, expectSignInLinkSent, newSignInLink };
