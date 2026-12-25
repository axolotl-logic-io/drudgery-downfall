import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";

function monsterGrid(page: Page): Locator {
  return page.getByRole(...named("list", FIGHTS_COPY.monstersLabel));
}

// A card in the Badlands grid, found by the name on its face.
function monsterCard(page: Page, monster: string): Locator {
  return monsterGrid(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

function choose(page: Page, monster: string): Locator {
  return monsterGrid(page).getByRole(
    ...named("button", FIGHTS_COPY.fightMonster(monster)),
  );
}

function fightButtons(page: Page): Locator {
  return monsterGrid(page).getByRole(...named("button", containing("Fight ")));
}

test.describe("the Badlands", () => {
  test("choosing a monster starts the fight, removes the Fight buttons and shows the fight on Home", async ({
    account,
    page,
    testData,
  }) => {
    // A monster can be fought once a grimoire has a task.
    await testData.task(await testData.grimoire(), "Water the plants");
    await logIn(page, account, "/badlands");
    const gnome = monsterCard(page, GNOME.name);
    await click(choose(page, GNOME.name));
    await expect(
      page.getByText("Finish your fight with the Gnome to choose another."),
    ).toBeFocused();
    // The card shows the fight in progress, with the monster's meter.
    await expect(
      gnome.getByText(FIGHTS_COPY.fightingLabel, { exact: true }),
    ).toBeVisible();
    await expect(
      gnome.getByRole(...named("meter", FIGHTS_COPY.meter(GNOME))),
    ).toHaveAttribute("value", String(GNOME.hitPoints));
    await expect(fightButtons(page)).toHaveCount(0);
    await click(page.getByRole(...named("link", HOME_COPY.headerLink)));
    await expect(
      page
        .getByRole(...named("region", GNOME.name))
        .getByRole(...named("meter", FIGHTS_COPY.meter(GNOME))),
    ).toHaveAttribute("value", String(GNOME.hitPoints));
  });
});
