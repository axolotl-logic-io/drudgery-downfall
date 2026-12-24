// Signing in and up through the site's pages, as a visitor does. For a test
// about something else, logIn in log-in-test-kit.ts signs in without the pages.

import { type BrowserContext, expect, type Page } from "@playwright/test";
import {
  click,
  fill,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { MS_PER_SECOND, SECONDS_PER_DAY } from "@/constants/shared/time.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox-test-kit.ts";

const SESSION_DAYS = 30;
// How far a session's expiry may be from 30 days after the check: the time
// between signing in and checking.
const EXPIRY_SLACK_SECONDS = 120;

// The page's own status line, where a form says what it did.
function formStatus(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole("main").getByRole("status");
}

// Asks for a sign-in link to address on the sign-in page, and checks the
// page says to check their email, as it does whether or not one is sent.
async function askForSignInLink(page: Page, address: string): Promise<void> {
  await open(page, "/login");
  await fill(
    page.getByRole(...named("textbox", LOGIN_COPY.emailLabel)),
    address,
  );
  await click(page.getByRole(...named("button", LOGIN_COPY.send)));
  await expect(formStatus(page)).toHaveText(LOGIN_COPY.checkEmail);
}

// Asks for a sign-in link to address, waits for its email, and returns the
// link.
async function newSignInLink(page: Page, address: string): Promise<string> {
  const sentBefore = (await emailsTo(address)).length;
  await askForSignInLink(page, address);
  const emails = await waitForEmailsTo(address, sentBefore + 1);
  return signInLinkIn(emails[sentBefore]);
}

// Checks that the browser holds a session that lasts 30 days from now.
async function expectSignedInFor30Days(context: BrowserContext): Promise<void> {
  const session = (await context.cookies()).find(
    (cookie) => cookie.name === SESSION_COOKIE_NAME,
  );
  const thirtyDaysOn =
    Date.now() / MS_PER_SECOND + SESSION_DAYS * SECONDS_PER_DAY;
  expect(session?.secure).toBe(true);
  expect(session?.expires).toBeGreaterThan(thirtyDaysOn - EXPIRY_SLACK_SECONDS);
  expect(session?.expires).toBeLessThan(thirtyDaysOn + EXPIRY_SLACK_SECONDS);
}

export { expectSignedInFor30Days, formStatus, newSignInLink };
