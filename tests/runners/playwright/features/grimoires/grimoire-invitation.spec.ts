import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  signInLinkIn,
  waitForEmailsTo,
} from "#tests/runners/playwright/shared/outbox-test-kit.ts";
import {
  click,
  fill,
  open,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";

test.describe("a grimoire invitation", () => {
  test("a person invited by email opens the grimoire from the link, and still sees it after a reload", async ({
    account,
    newDevice,
    otherAccount,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Shared garden");
    await logIn(page, account, `/grimoires/${grimoire.id}`);
    const header = page.getByRole("banner");
    const members = header.getByRole(
      ...named("link", GRIMOIRE_MEMBERS_COPY.heading),
    );
    await click(members);
    await fill(
      page.getByRole(...named("textbox", GRIMOIRE_MEMBERS_COPY.emailLabel)),
      otherAccount.email,
    );
    await expect(members).toHaveCount(0);
    await click(
      page.getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.invite)),
    );
    const [email] = await waitForEmailsTo(otherAccount.email, 1);
    const invitee = await newDevice();
    const joinedPage = await invitee.newPage();
    await open(joinedPage, signInLinkIn(email));
    const accept = joinedPage.getByRole(
      ...named("button", LINK_PAGE_COPY.continue),
    );
    await click(accept);
    await expect(joinedPage).toHaveURL(`/grimoires/${grimoire.id}`);
    const heading = joinedPage.getByRole(
      ...named("heading", grimoire.name, { level: 1 }),
    );
    await expect(heading).toBeVisible();
    await revisit(joinedPage, "reload");
    await expect(heading).toBeVisible();
  });
});
