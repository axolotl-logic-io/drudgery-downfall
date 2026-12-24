import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { browserBar } from "#tests/runners/playwright/shared/parts/browser-bar/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import {
  open,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import {
  DARK_INK,
  LIGHT_INK,
} from "#tests/runners/playwright/shared/theme-ink-test-kit.ts";
import { BROWSER_BAR_COLORS } from "@/components/features/site/browser-bar-colors.ts";

const TIMER = "/timer/50/10/0";
const FOCUS_TIMER = `${TIMER}?mode=focus&theme=dark`;

test.describe("a timer link's theme", () => {
  test("a Focus link that names the dark theme shows it, and Back and Forward change the theme with the link", async ({
    page,
  }) => {
    await open(page, TIMER);
    await expect(page.getByRole("main")).toHaveCSS("color", LIGHT_INK);
    await open(page, FOCUS_TIMER);
    await expect(page.getByRole("timer")).toBeVisible();
    await expect(timerPanel.trigger(page)).toBeVisible();
    await expect(page.getByRole("main")).toHaveCSS("color", DARK_INK);
    await revisit(page, "back");
    await expect(page.getByRole("main")).toHaveCSS("color", LIGHT_INK);
    await revisit(page, "forward");
    await expect(page.getByRole("main")).toHaveCSS("color", DARK_INK);
  });
});

test.describe("the site's theme", () => {
  test.describe("on a dark device with no saved theme", () => {
    test.use({ colorScheme: "dark" });

    test("the site starts in the dark theme, and a light link still shows light", async ({
      page,
    }) => {
      await open(page, TIMER);
      await expect(page.getByRole("main")).toHaveCSS("color", DARK_INK);
      expect(await browserBar.color(page)).toBe(BROWSER_BAR_COLORS.dark);
      await open(page, `${TIMER}?theme=light`);
      await expect(page.getByRole("main")).toHaveCSS("color", LIGHT_INK);
      expect(await browserBar.color(page)).toBe(BROWSER_BAR_COLORS.light);
    });
  });
});
