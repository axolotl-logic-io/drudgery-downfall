import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import {
  expectSignedInFor30Days,
  newSignInLink,
} from "#tests/runners/playwright/shared/sign-in-pages-test-kit.ts";
import { click, fill, open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { HOME_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";

test.describe("signing up and signing in", () => {
  test("a visitor signs up from an emailed link, then signs in on another device from a new one", async ({
    context,
    newAddress,
    newDevice,
    page,
  }) => {
    await test.step("continuing from the emailed link signs the new user in", async () => {
      await open(page, await newSignInLink(page, newAddress));
      await fill(page.getByRole(...named("textbox", t("account.nameLabel"))), "Mabel");
      await click(page.getByRole(...named("button", t("linkPage.continue"))));

      await expect(page).toHaveURL(NEW_GOAL_PATH);
      await expectSignedInFor30Days(context);
    });

    await test.step("another device continues from a link without a name", async () => {
      const link = await newSignInLink(page, newAddress);
      const device = await newDevice();
      const phone = await device.newPage();
      await open(phone, link);
      await click(phone.getByRole(...named("button", t("linkPage.continue"))));

      await expect(phone).toHaveURL(HOME_PATH);
      await expectSignedInFor30Days(device);
      const pinned = phone.getByRole(...named("region", t("home.pinned"))).getByRole("region");
      await expect(pinned).toHaveCount(1);
      await expect(pinned).toHaveAccessibleName(t("home.widgets.inbox.name"));
      await open(phone, "/settings");
      await expect(phone.getByRole("main")).toContainText("Mabel");
    });
  });
});
