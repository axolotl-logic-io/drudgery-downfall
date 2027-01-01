import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click, fill } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { FIGHT_MODES } from "@/shared/constants/fights.ts";

function hitPoints(page: Page): Locator {
  return page.getByRole(...named("meter", t("fights.meter", { monster: GNOME.name })));
}

test.describe("the Badlands", () => {
  for (const mode of FIGHT_MODES) {
    test(`a ${mode} fight starts from its mode, then replaces the Badlands until it ends`, async ({
      account,
      page,
      testData,
    }) => {
      await testData.task(await testData.grimoire(), "Water the plants");
      await logIn(page, account, "/badlands");
      await click(page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode }))));
      await click(
        page.getByRole(...named("link", t("fights.fightMonster", { monster: GNOME.name }))),
      );
      await fill(page.getByRole(...named("textbox", t("skirmish.nicknameLabel"))), "Dipper");
      await click(page.getByRole(...named("button", t("skirmish.start"))));

      await expect(page).toHaveURL(/\/s\/[^/]+$/u);
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));
      const fightUrl = page.url();
      const banner = {
        live: { name: t("skirmish.phaseRound", { phase: "work", round: 1 }), position: "sticky" },
        correspondence: { name: t("fights.modes.correspondence.name"), position: "static" },
      }[mode];
      await expect(page.getByRole(...named("region", banner.name))).toHaveCSS(
        "position",
        banner.position,
      );

      await click(page.getByRole(...named("link", t("home.heading"))));
      const card = page.getByRole(...named("region", GNOME.name));
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));
      await expect(card.getByRole(...named("link", t("skirmish.return")))).toBeVisible();

      await page.goto("/badlands");
      await expect(page).toHaveURL(fightUrl);
    });
  }
});
