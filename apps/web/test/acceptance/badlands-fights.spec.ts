// Issues #1386 and #1446, one acceptance test per scenario.
import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { EXPERIENCE_COPY } from "@/copy/features/experience/experience.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { GLUTTON, GNOME } from "../support/fights-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { boxOf, click, open } from "../support/stable/playwright.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import {
  BANK,
  daysAgo,
  type Life,
  life,
  seedHits,
  seedWounds,
  stretchSquare,
} from "./badlands-fight-test-kit.ts";

const NEAR_SLAYING = 4;
const MISSES_BEFORE_DEFEAT = 24;

function health(page: Page): Locator {
  return page.getByRole(...named("meter", HEALTH_COPY.health));
}

function hitPoints(page: Page, monster: Monster): Locator {
  return page.getByRole(...named("meter", FIGHTS_COPY.meter(monster)));
}

function chooseFight(page: Page): Locator {
  return page.getByRole(
    ...named("button", FIGHTS_COPY.fightMonster(GNOME.name)),
  );
}

function tasksPath({ grimoire, tasksId }: Life): string {
  return `/grimoires/${grimoire.id}?section=${tasksId}`;
}

function uncheckedBank(page: Page): Locator {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByText(BANK, { exact: true }) })
    .getByRole("checkbox", { checked: false });
}

async function checkOffBank(page: Page, setup: Life): Promise<void> {
  await open(page, tasksPath(setup));
  await click(uncheckedBank(page));
  await expect(
    page.getByRole(...named("button", PASSAGES_COPY.undo)),
  ).toBeEnabled();
  await open(page, "/");
}

test.describe("a monster with 1 hit point left", () => {
  test("a check-off slays it, gives experience and lets a new fight start", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GLUTTON.id, daysAgo(setup, NEAR_SLAYING, 1));
    await seedHits(setup, NEAR_SLAYING);
    await logIn(page, account);
    await expect(hitPoints(page, GLUTTON)).toHaveAttribute("value", "1");
    await click(stretchSquare(page, setup));
    const feedback = page.getByRole(
      ...named("status", EXPERIENCE_COPY.heading),
    );
    await expect(feedback).toContainText(EXPERIENCE_COPY.slew(GLUTTON.name));
    await expect(feedback).toContainText("+12 experience");
    await expect(hitPoints(page, GLUTTON)).toHaveCount(0);
    await open(page, "/badlands");
    await expect(chooseFight(page)).toBeVisible();
  });
});

test.describe("defeat in a fight", () => {
  test("check-offs restore health after defeat", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData: data }) => {
    const setup = await life(account, data);
    await seedWounds(setup, MISSES_BEFORE_DEFEAT);
    await seedFight(account, GLUTTON.id, daysAgo(setup, 1, 1));
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "0");
    await open(page, "/badlands");
    await expect(page.getByText(FIGHTS_COPY.noHealth)).toBeVisible();
    await open(page, "/");
    await checkOffBank(page, setup);
    await expect(health(page)).toHaveAttribute("value", "0");
    await click(stretchSquare(page, setup));
    await expect(health(page)).toHaveAttribute("value", "3");
    await expect(hitPoints(page, GLUTTON)).toHaveCount(0);
  });
});

test.describe("fleeing a fight", () => {
  test("fleeing stops the damage", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    const fight = await seedFight(account, GLUTTON.id, daysAgo(setup, 1, 1));
    await getDb()
      .update(tasks)
      .set({ createdAt: daysAgo(setup, 0) })
      .where(eq(tasks.id, setup.stretch.id));
    await logIn(page, account);
    const dailies = page.getByRole(
      ...named("heading", CADENCE_COPY.words("daily").heading),
    );
    const before = await boxOf(dailies);
    await click(page.getByRole(...named("button", FIGHTS_COPY.flee)));
    const notice = page
      .getByRole("status")
      .filter({ hasText: FIGHTS_COPY.fled(GLUTTON.name) });
    await expect(notice).toBeVisible();
    await expect(
      page.getByRole(...named("link", FIGHTS_COPY.choose)),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("button", PASSAGES_COPY.undo)),
    ).toBeEnabled();
    await expect(
      page.getByText("No change to health or experience.", { exact: true }),
    ).toHaveCount(0);
    expect((await boxOf(dailies)).y).toBe(before.y);
    // Place the saved Flee and the task before yesterday's midnight, then
    // refresh the page's reads without checking off the missed period.
    await getDb()
      .update(fightRecords)
      .set({ fledAt: daysAgo(setup, 1, 2) })
      .where(eq(fightRecords.id, fight));
    await getDb()
      .update(tasks)
      .set({ createdAt: daysAgo(setup, 1) })
      .where(eq(tasks.id, setup.stretch.id));
    await checkOffBank(page, setup);
    await expect(health(page)).toHaveAttribute("value", "100");
  });
});
