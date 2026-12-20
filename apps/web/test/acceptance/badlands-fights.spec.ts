// Issues #1386 and #1446, one acceptance test per scenario.
import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { fighters } from "@/server/infrastructure/db/tables/fights.ts";
import { spells } from "@/server/infrastructure/db/tables/passages.ts";
import type { Monster } from "@/shared/domain/fights/monsters.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { EXPERIENCE_COPY } from "@/shared/presentation/copy/experience.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { HEALTH_COPY } from "@/shared/presentation/copy/health.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { GHOUL, SKELETON } from "../support/fights-test-kit.ts";
import { turnOverCard } from "../support/parts/badlands/playwright.ts";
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
    ...named("button", FIGHTS_COPY.fightMonster(SKELETON.name)),
  );
}

function tasksPath({ quest, tasksId }: Life): string {
  return `/grimoires/${quest.id}?section=${tasksId}`;
}

function bankCheckbox(page: Page, checked: boolean): Locator {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByText(BANK, { exact: true }) })
    .getByRole("checkbox", { checked });
}

async function checkOffBank(page: Page, setup: Life): Promise<void> {
  await open(page, tasksPath(setup));
  await click(bankCheckbox(page, false));
  await expect(
    page.getByRole(...named("button", PASSAGES_COPY.undo)),
  ).toBeEnabled();
  await open(page, "/");
}

test.describe("use_case_slay_monster", () => {
  test("slaying a monster", async ({ account, page, testData: data }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, NEAR_SLAYING, 1));
    await seedHits(setup, NEAR_SLAYING);
    await logIn(page, account);
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "1");
    await click(stretchSquare(page, setup));
    const feedback = page.getByRole(
      ...named("status", EXPERIENCE_COPY.heading),
    );
    await expect(feedback).toContainText(EXPERIENCE_COPY.slew(GHOUL.name));
    await expect(feedback).toContainText("+12 experience");
    await expect(hitPoints(page, GHOUL)).toHaveCount(0);
    await open(page, "/badlands");
    await turnOverCard(page, SKELETON.name);
    await expect(chooseFight(page)).toBeVisible();
  });
});

test.describe("use_case_defeated", () => {
  test("check-offs restore health after defeat", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData: data }) => {
    const setup = await life(account, data);
    await seedWounds(setup, MISSES_BEFORE_DEFEAT);
    await seedFight(account, GHOUL.id, daysAgo(setup, 1, 1));
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "0");
    await open(page, "/badlands");
    await expect(page.getByText(FIGHTS_COPY.noHealth)).toBeVisible();
    await open(page, "/");
    await checkOffBank(page, setup);
    await expect(health(page)).toHaveAttribute("value", "0");
    await click(stretchSquare(page, setup));
    await expect(health(page)).toHaveAttribute("value", "3");
    await expect(hitPoints(page, GHOUL)).toHaveCount(0);
  });
});

test.describe("use_case_flee", () => {
  test("fleeing stops the damage", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    const fight = await seedFight(account, GHOUL.id, daysAgo(setup, 1, 1));
    await getDb()
      .update(spells)
      .set({ createdAt: daysAgo(setup, 0) })
      .where(eq(spells.id, setup.stretch.id));
    await logIn(page, account);
    const dailies = page.getByRole(
      ...named("heading", CADENCE_COPY.words("daily").heading),
    );
    const before = await boxOf(dailies);
    await click(page.getByRole(...named("button", FIGHTS_COPY.flee)));
    const notice = page
      .getByRole("status")
      .filter({ hasText: FIGHTS_COPY.fled(GHOUL.name) });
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
      .update(fighters)
      .set({ leftAt: daysAgo(setup, 1, 2) })
      .where(eq(fighters.fightId, fight));
    await getDb()
      .update(spells)
      .set({ createdAt: daysAgo(setup, 1) })
      .where(eq(spells.id, setup.stretch.id));
    await checkOffBank(page, setup);
    await expect(health(page)).toHaveAttribute("value", "100");
  });
});
