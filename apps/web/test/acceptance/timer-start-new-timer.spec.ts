import { expect } from "@playwright/test";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { test } from "../support/playwright/fixtures.ts";
import { open } from "../support/stable/playwright.ts";

test.describe("use_case_timer_return_to_setup", () => {
  test("an old setup link opens the Timer page", {
    tag: "@navigation-context",
  }, async ({ page }) => {
    await open(page, "/timer/setup");

    await expect(page).toHaveURL("/timer");
    await expect(page.getByText(TIMER_COPY.idle)).toBeVisible();
  });
});
