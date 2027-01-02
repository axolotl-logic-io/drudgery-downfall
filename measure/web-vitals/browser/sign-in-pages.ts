import { expect, type Page } from "@playwright/test";
import { t } from "#samples/site-text.ts";
import { SIGN_IN_LINK_MINUTES } from "@/shared/constants/accounts.ts";
import { named } from "./named.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox.ts";
import { emailsTo } from "./outbox-files.ts";
import { click, fill, open } from "./page-actions.ts";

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

export { expectSignInLinkSent, newSignInLink };
