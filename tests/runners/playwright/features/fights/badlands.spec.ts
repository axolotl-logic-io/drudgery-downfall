import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";

function monsterGrid(page: Page): Locator {
  return page.getByRole(...named("list", t("fights.monstersLabel")));
}

function monsterCard(page: Page, monster: string): Locator {
  return monsterGrid(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

function choose(page: Page, monster: string): Locator {
  return monsterGrid(page).getByRole(
    ...named("button", t("fights.fightMonster", { monster })),
  );
}

function fightButtons(page: Page): Locator {
  return monsterGrid(page).getByRole(
    ...named(
      "button",
      containing(t("fights.fightMonster", { monster: "" }).trim()),
    ),
  );
}

test.describe("the Badlands", () => {
  test("choosing a monster starts the fight, removes the Fight buttons and shows the fight on Home", async ({
    account,
    page,
    testData,
  }) => {
    await testData.task(await testData.grimoire(), "Water the plants");
    await logIn(page, account, "/badlands");
    const gnome = monsterCard(page, GNOME.name);
    await click(choose(page, GNOME.name));
    await expect(
      page.getByText(t("fights.finishFight", { monster: GNOME.name })),
    ).toBeFocused();
    await expect(
      gnome.getByText(t("fights.fightingLabel"), { exact: true }),
    ).toBeVisible();
    await expect(
      gnome.getByRole(
        ...named("meter", t("fights.meter", { monster: GNOME.name })),
      ),
    ).toHaveAttribute("value", String(GNOME.hitPoints));
    await expect(fightButtons(page)).toHaveCount(0);
    await click(page.getByRole(...named("link", t("home.heading"))));
    await expect(
      page
        .getByRole(...named("region", GNOME.name))
        .getByRole(
          ...named("meter", t("fights.meter", { monster: GNOME.name })),
        ),
    ).toHaveAttribute("value", String(GNOME.hitPoints));
  });
});
