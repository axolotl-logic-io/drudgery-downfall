import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { signInLinkIn, waitForEmailsTo } from "#tests/runners/playwright/shared/outbox-test-kit.ts";
import { click, fill, open, revisit } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

test.describe("a goal invitation", () => {
  test("a person invited by email opens the goal from the link, and still sees it after a reload", async ({
    account,
    newDevice,
    otherAccount,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Shared garden");
    await logIn(page, account, `/goals/${goal.id}`);
    const header = page.getByRole("banner");
    const members = header.getByRole(...named("link", t("goalMembers.heading")));
    await click(members);
    await fill(
      page.getByRole(...named("textbox", t("goalMembers.emailLabel"))),
      otherAccount.email,
    );
    await expect(members).toHaveCount(0);
    await click(page.getByRole(...named("button", t("goalMembers.invite"))));
    const [email] = await waitForEmailsTo(otherAccount.email, 1);
    const invitee = await newDevice();
    const joinedPage = await invitee.newPage();
    await open(joinedPage, signInLinkIn(email));
    const accept = joinedPage.getByRole(...named("button", t("linkPage.continue")));
    await click(accept);
    await expect(joinedPage).toHaveURL(`/goals/${goal.id}`);
    const heading = joinedPage.getByRole(...named("heading", goal.name, { level: 1 }));
    await expect(heading).toBeVisible();
    await revisit(joinedPage, "reload");
    await expect(heading).toBeVisible();
  });
});
