import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click, revisit } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { FIGHT_MODES } from "@/shared/constants/fights.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";

function hitPoints(page: Page): Locator {
  return page.getByRole(...named("meter", t("fights.meter", { monster: GNOME.name })));
}

async function expectFightTrail(page: Page): Promise<void> {
  await expect(page).toHaveURL("/fight");
  await expect(
    page.getByRole(...named("region", t("site.breadcrumbs"))).getByRole("heading", { level: 1 }),
  ).toHaveText(t("fights.heading"));
  await expect(
    page.getByRole(...named("navigation", t("site.breadcrumbs"))).getByRole("link"),
  ).toHaveText([t("home.heading")]);
}

test.describe("the Fight page", () => {
  for (const mode of FIGHT_MODES) {
    test(`a ${mode} fight takes the place of the choices until it ends`, async ({
      account,
      page,
      testData,
    }) => {
      await testData.task(await testData.grimoire(), "Water the plants");
      await logIn(page, account, "/fight");
      await expectFightTrail(page);
      await click(page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode }))));
      await click(
        page.getByRole(...named("link", t("fights.fightMonster", { monster: GNOME.name }))),
      );
      await click(page.getByRole(...named("button", t("skirmish.start"))));

      await expectFightTrail(page);
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));
      const banner = {
        live: t("skirmish.phaseRound", { phase: "work", round: 1 }),
        correspondence: t("fights.modes.correspondence.name"),
      }[mode];
      await expect(page.getByRole(...named("region", banner))).toHaveCSS("position", "static");

      await revisit(page, "back");
      await expect(page.getByText(t("skirmish.refused.busy"))).toBeVisible();
      await expect(page.getByRole(...named("button", t("skirmish.start")))).toHaveCount(0);

      await click(page.getByRole(...named("link", t("home.heading"))));
      const card = page.getByRole(...named("region", GNOME.name));
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));
      await click(card.getByRole(...named("link", t("skirmish.return"))));
      await expectFightTrail(page);
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));

      const ending = page.getByRole(...named("region", t("skirmish.ended.over")));
      await click(page.getByRole(...named("button", t("fights.flee"))));
      await expect(ending).toBeVisible();
      await expectFightTrail(page);
      await expect(
        page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode }))),
      ).toBeVisible();

      await click(ending.getByRole(...named("button", t("skirmish.ended.undoFlee"))));
      await expect(hitPoints(page)).toBeVisible();
      await expectFightTrail(page);
    });
  }

  test("a won fight shows how it ended, above the next choices", async ({ account, page }) => {
    const startedAt = new Date(Date.now() - 2 * MS_PER_HOUR);
    const slainAt = new Date(Date.now() - MS_PER_HOUR);
    await seedFight(account, GNOME.id, startedAt, { slainAt });
    await logIn(page, account, "/fight");

    await expectFightTrail(page);
    await expect(
      page.getByRole(...named("region", t("skirmish.ended.won", { monster: GNOME.name }))),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode: "live" }))),
    ).toBeVisible();
  });
});
