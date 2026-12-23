import { expect } from "@playwright/test";
import { APPEARANCE_PREFERENCE_PATH } from "@/components/features/appearance/theme-choice.ts";
import { BROWSER_BAR_COLORS } from "@/components/features/site/browser-bar-colors.ts";
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { browserBar } from "../support/parts/browser-bar/playwright.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { timerPanel } from "../support/parts/timer-panel/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { named } from "../support/stable/named.ts";
import { click, open, revisit } from "../support/stable/playwright.ts";

const TIMER = "/timer/50/10/0";
const FOCUS_TIMER = `${TIMER}?mode=focus&theme=dark`;
const DARK_INK = "rgb(238, 228, 210)";
const LIGHT_INK = "rgb(52, 32, 18)";

test.describe("a timer link's theme", () => {
  test("a Focus link that names the dark theme shows it, and Back and Forward change the theme with the link", {
    tag: "@navigation-context",
  }, async ({ page }) => {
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

test.describe("the theme choice", () => {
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

    test("a chosen light theme stays, in the page and the browser's bar", async ({
      page,
    }) => {
      await open(page, TIMER);
      const panel = await sitePanel.open(page);
      const saved = page.waitForResponse(`**${APPEARANCE_PREFERENCE_PATH}`);
      await click(panel.getByRole(...named("radio", THEME_COPY.themes.light)));
      await expect(page.getByRole("main")).toHaveCSS("color", LIGHT_INK);
      await expect
        .poll(async () => await browserBar.color(page))
        .toBe(BROWSER_BAR_COLORS.light);
      await saved;

      await open(page, TIMER);
      await expect(page.getByRole("main")).toHaveCSS("color", LIGHT_INK);
      expect(await browserBar.color(page)).toBe(BROWSER_BAR_COLORS.light);
    });
  });
});
