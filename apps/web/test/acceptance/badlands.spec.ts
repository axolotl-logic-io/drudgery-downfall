// Issues #1443 and #1474, one acceptance test per scenario, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { GNOME } from "../support/fights-test-kit.ts";
import {
  monsterCard,
  monsterGrid,
} from "../support/parts/badlands/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import { click } from "../support/stable/playwright.ts";
import {
  checkOffAt,
  taskIdentity,
} from "../support/test-database/check-off-test-kit.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import {
  daysAgo,
  type Life,
  life,
  seedWounds,
} from "./badlands-fight-test-kit.ts";

const EXTRA_ADDITIONS = 44;
const MORNING = 8;
const MISSES_BEFORE_FIGHT = 17;

async function prepare(account: User, data: TestData): Promise<Life> {
  const setup = await life(account, data);
  const { grimoire, timeZone } = setup;
  await seedWounds(setup, MISSES_BEFORE_FIGHT);
  const completed = await data.task(grimoire, "Completed task");
  await checkOffAt(account, grimoire, taskIdentity(completed), {
    at: daysAgo(setup, 1, MORNING),
    timeZone,
  });
  await getDb()
    .insert(events)
    .values(
      Array.from({ length: EXTRA_ADDITIONS }, () => ({
        userId: account.id,
        event: "adding" as const,
        grimoireId: grimoire.id,
        source: crypto.randomUUID(),
      })),
    );
  return setup;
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
  test("choosing a monster starts the fight, removes the Fight buttons and links to the fight on Home", {
    tag: "@keyboard-focus",
  }, async ({ account, page, testData }) => {
    await prepare(account, testData);
    await logIn(page, account, "/badlands");
    const gnome = monsterCard(page, GNOME.name);
    await click(choose(page, GNOME.name));
    const currentFight = page.getByRole(
      ...named("link", FIGHTS_COPY.fightOnHome),
    );
    await expect(currentFight).toBeFocused();
    await expect(
      page.getByText(FIGHTS_COPY.finishFight(GNOME.name)),
    ).toBeVisible();
    // The card shows the fight in progress, with the monster's meter.
    await expect(
      gnome.getByText(FIGHTS_COPY.fightingLabel, { exact: true }),
    ).toBeVisible();
    await expect(
      gnome.getByRole(...named("meter", FIGHTS_COPY.meter(GNOME))),
    ).toHaveAttribute("value", String(GNOME.hitPoints));
    await expect(fightButtons(page)).toHaveCount(0);
    await click(currentFight);
    await expect(
      page
        .getByRole(...named("region", GNOME.name))
        .getByRole(...named("meter", FIGHTS_COPY.meter(GNOME))),
    ).toHaveAttribute("value", String(GNOME.hitPoints));
  });
});
