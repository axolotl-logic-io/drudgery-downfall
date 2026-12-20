// Issues #1443 and #1474, one acceptance test per scenario, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { SKELETON } from "../support/fights-test-kit.ts";
import {
  monsterGrid,
  turnOverCard,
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
const ADDITIONS_WHEN_DEFEATED = 48;
const MORNING = 8;
const MISSES_BEFORE_FIGHT = 17;
const MISSES_TO_DEFEAT = 25;

async function prepare(
  account: User,
  data: TestData,
  defeated = false,
): Promise<Life> {
  const setup = await life(account, data);
  const { quest, timeZone } = setup;
  let additions = EXTRA_ADDITIONS;
  let misses = MISSES_BEFORE_FIGHT;
  if (defeated) {
    misses = MISSES_TO_DEFEAT;
    additions = ADDITIONS_WHEN_DEFEATED;
  }
  await seedWounds(setup, misses);
  if (!defeated) {
    const completed = await data.task(quest, "Completed task");
    await checkOffAt(account, quest, taskIdentity(completed), {
      at: daysAgo(setup, 1, MORNING),
      timeZone,
    });
  }
  await getDb().transaction((tx) =>
    recordEvents(
      tx,
      { user: account.id, questId: quest.id },
      "adding",
      Array.from({ length: additions }, () => crypto.randomUUID()),
    ),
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

test.describe("use_case_badlands_fight", () => {
  test("starting a Badlands fight from the Badlands", {
    tag: "@keyboard-focus",
  }, async ({ account, page, testData }) => {
    await prepare(account, testData);
    await logIn(page, account, "/badlands");
    const skeleton = await turnOverCard(page, SKELETON.name);
    await click(choose(page, SKELETON.name));
    const currentFight = page.getByRole(
      ...named("link", FIGHTS_COPY.fightOnHome),
    );
    await expect(currentFight).toBeFocused();
    await expect(
      page.getByText(FIGHTS_COPY.finishFight(SKELETON.name)),
    ).toBeVisible();
    // The card turns face up, sealed as the fight in progress, with the
    // monster's meter.
    await expect(
      skeleton.getByRole(
        ...named("button", FIGHTS_COPY.turnOver(SKELETON.name)),
      ),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(
      skeleton.getByText(FIGHTS_COPY.fightingLabel, { exact: true }),
    ).toBeVisible();
    await expect(
      skeleton.getByRole(...named("meter", FIGHTS_COPY.meter(SKELETON))),
    ).toHaveAttribute("value", String(SKELETON.hitPoints));
    await expect(fightButtons(page)).toHaveCount(0);
    await click(currentFight);
    await expect(
      page
        .getByRole(...named("region", SKELETON.name))
        .getByRole(...named("meter", FIGHTS_COPY.meter(SKELETON))),
    ).toHaveAttribute("value", String(SKELETON.hitPoints));
  });
});
