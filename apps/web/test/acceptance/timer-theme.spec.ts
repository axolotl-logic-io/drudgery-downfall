import { expect } from "@playwright/test";
import { timerPreferences } from "../support/parts/timer-preferences/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { open, revisit } from "../support/stable/playwright.ts";

const TIMER = "/timer/50/10/0";
const FOCUS_TIMER = `${TIMER}?mode=focus&theme=espresso-leather`;
const ESPRESSO = "rgb(246, 228, 192)";
const IVORY = "rgb(52, 32, 18)";

test.describe("use_case_timer_link_theme", () => {
  test("a Focus link uses Espresso Leather and history follows the link", {
    tag: ["@navigation-context", "@cross-browser"],
  }, async ({ page }) => {
    await open(page, TIMER);
    await expect(page.getByRole("main")).toHaveCSS("color", IVORY);
    await open(page, FOCUS_TIMER);
    await expect(page.getByRole("timer")).toBeVisible();
    await expect(timerPreferences.trigger(page)).toBeHidden();
    await expect(page.getByRole("main")).toHaveCSS("color", ESPRESSO);
    await revisit(page, "back");
    await expect(page.getByRole("main")).toHaveCSS("color", IVORY);
    await revisit(page, "forward");
    await expect(page.getByRole("main")).toHaveCSS("color", ESPRESSO);
  });
});
