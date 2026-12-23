// Issues #1388 and #1447, one acceptance test per scenario, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { PROFILE_COPY } from "@/copy/features/accounts/profile.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";
import { fixtureMonster, GLUTTON } from "../support/fights-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { testDatabaseTime } from "../support/test-database/clock-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";

const PROFILE = "/profile";
const PARASITE = fixtureMonster("parasite");
const GLUTTONS_SLAIN = 3;
const SLAIN: readonly Monster[] = [GLUTTON, GLUTTON, GLUTTON, PARASITE];

function bestiary(page: Page): Locator {
  return page.getByRole(...named("region", PROFILE_COPY.bestiary));
}

function row(page: Page, monster: string): Locator {
  return bestiary(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

test.describe("the bestiary on Profile", () => {
  test("lists every monster and counts those slain", async ({
    account,
    page,
  }) => {
    const today = localDate(await testDatabaseTime(), "UTC");
    await Promise.all(
      SLAIN.map((monster, index) =>
        seedFight(
          account,
          monster.id,
          startOfDate(addDays(today, -2 * (index + 1)), "UTC"),
          {
            slainAt: startOfDate(addDays(today, -2 * index - 1), "UTC"),
          },
        ),
      ),
    );
    await logIn(page, account, PROFILE);
    const card = bestiary(page);
    await expect(
      card.getByText(PROFILE_COPY.monstersSlain(SLAIN.length), { exact: true }),
    ).toBeVisible();
    await expect(card.getByRole("heading", { level: 3 })).toHaveText(
      MONSTERS.map(({ name }) => name),
    );
    const glutton = row(page, GLUTTON.name);
    await expect(
      glutton.getByText(PROFILE_COPY.slain(GLUTTONS_SLAIN), { exact: true }),
    ).toBeVisible();
    await expect(glutton.getByText(HOME_COPY.heading)).toBeVisible();
    await Promise.all(
      FIGHTS_COPY.attackRules(GLUTTON).map((rule) =>
        expect(glutton.getByText(rule, { exact: true })).toBeVisible(),
      ),
    );
    await expect(
      glutton.getByText(FIGHTS_COPY.capacity(GLUTTON)),
    ).toBeVisible();
    await expect(
      row(page, PARASITE.name).getByText(PROFILE_COPY.slain(1), {
        exact: true,
      }),
    ).toBeVisible();
    const gnome = row(page, "Gnome");
    await expect(
      gnome.getByText(PROFILE_COPY.slain(0), { exact: true }),
    ).toBeVisible();
  });
});
