// Issues #1388 and #1447, one acceptance test per scenario, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { MONSTERS } from "@/shared/domain/fights/monsters.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/domain/streaks/streaks.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { fixtureMonster, GHOUL } from "../support/fights-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { testDatabaseTime } from "../support/test-database/clock-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";

const PROFILE = "/profile";
const REVENANT = fixtureMonster("revenant");

function bestiary(page: Page): Locator {
  return page.getByRole(...named("region", PROFILE_COPY.bestiary));
}

function row(page: Page, monster: string): Locator {
  return bestiary(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

test.describe("use_case_bestiary", () => {
  test("counting slain monsters", async ({ account, page }) => {
    const today = localDate(await testDatabaseTime(), "UTC");
    await Promise.all(
      [GHOUL, GHOUL, GHOUL, REVENANT].map((monster, index) =>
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
      card.getByText("4 monsters slain", { exact: true }),
    ).toBeVisible();
    await expect(card.getByRole("heading", { level: 3 })).toHaveText(
      MONSTERS.map(({ name }) => name),
    );
    const ghoul = row(page, GHOUL.name);
    await expect(
      ghoul.getByText("Slain 3 times", { exact: true }),
    ).toBeVisible();
    await expect(ghoul.getByText(HOME_COPY.heading)).toBeVisible();
    await expect(
      ghoul.getByText("Deals 4 damage per missed recurring task", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(ghoul.getByText(FIGHTS_COPY.capacity(GHOUL))).toBeVisible();
    await expect(
      row(page, REVENANT.name).getByText("Slain once", { exact: true }),
    ).toBeVisible();
    const skeleton = row(page, "Skeleton");
    await expect(
      skeleton.getByText("Not yet slain", { exact: true }),
    ).toBeVisible();
  });
});
