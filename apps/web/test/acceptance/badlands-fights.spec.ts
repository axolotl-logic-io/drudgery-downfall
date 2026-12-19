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
import {
  checkOffAt,
  taskIdentity,
} from "../support/test-database/check-off-test-kit.ts";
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

const OLDER_FIGHT_DAYS_AGO = 3;
const NEAR_SLAYING = 4;
const WOUND_MISSES = 4;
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

test.describe("use_case_badlands_fight", () => {
  test("no task in scope, no fight", { tag: "@discoverability" }, async ({
    account,
    page,
  }) => {
    await logIn(page, account);
    await open(page, "/badlands");
    await turnOverCard(page, SKELETON.name);
    await expect(
      page.getByText(FIGHTS_COPY.requiredWork(SKELETON)),
    ).toBeVisible();
    await expect(chooseFight(page)).toBeDisabled();
  });

  test("a missed day outside a fight does no damage", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, OLDER_FIGHT_DAYS_AGO), {
      fledAt: daysAgo(setup, OLDER_FIGHT_DAYS_AGO, 1),
    });
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "100");
  });

  test("a missed day in a fight costs the attack power", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, 1, 1));
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "96");
  });

  test("a recurring check-off hits the monster", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, 0, 1));
    await logIn(page, account);
    const today = stretchSquare(page, setup);
    await expect(today).toBeVisible();
    await expect(page.getByText(BANK, { exact: true })).toHaveCount(0);
    await click(today);
    const feedback = page.getByRole(
      ...named("status", EXPERIENCE_COPY.heading),
    );
    await expect(feedback).toContainText("+3 experience");
    await expect(feedback).toContainText("2 damage dealt");
    await expect(feedback.getByRole(...named("img", GHOUL.name))).toBeVisible();
    await expect(feedback).not.toContainText("health");
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "7");
    await expect(health(page)).toHaveAttribute("value", "100");
  });

  test("a late check-off hits in its period and takes back the damage", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, 1, 1));
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "96");
    await click(stretchSquare(page, setup, 1));
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "7");
    await expect(health(page)).toHaveAttribute("value", "100");
  });

  test("a recurring check-off heals outside a fight", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedWounds(setup, WOUND_MISSES);
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "84");
    await click(stretchSquare(page, setup));
    const feedback = page.getByRole(
      ...named("status", EXPERIENCE_COPY.heading),
    );
    await expect(feedback).toContainText("+3 experience");
    await expect(feedback).toContainText("+3 health");
    await expect(feedback).not.toContainText("damage dealt");
    await expect(health(page)).toHaveAttribute("value", "87");
  });

  test("a one-off check-off against an immune monster leaves health and hit points unchanged", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedWounds(setup, WOUND_MISSES);
    await seedFight(account, GHOUL.id, daysAgo(setup, 0, 1));
    await logIn(page, account);
    await expect(health(page)).toHaveAttribute("value", "84");
    await checkOffBank(page, setup);
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "9");
    await expect(health(page)).toHaveAttribute("value", "84");
  });

  test("unchecking a one-off task takes back its hit", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData: data }) => {
    const setup = await life(account, data);
    await seedWounds(setup, WOUND_MISSES);
    await seedFight(account, SKELETON.id, daysAgo(setup, 0, 1));
    await logIn(page, account);
    await checkOffBank(page, setup);
    await expect(hitPoints(page, SKELETON)).toHaveAttribute("value", "4");
    await open(page, tasksPath(setup));
    await click(bankCheckbox(page, true));
    await expect(bankCheckbox(page, false)).toBeEnabled();
    await open(page, "/");
    await expect(hitPoints(page, SKELETON)).toHaveAttribute("value", "6");
    await expect(health(page)).toHaveAttribute("value", "84");
  });

  test("a one-off check-off deals two damage during a Skeleton fight", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedWounds(setup, WOUND_MISSES);
    await getDb()
      .update(spells)
      .set({ createdAt: daysAgo(setup, 1) })
      .where(eq(spells.id, setup.bank.id));
    await checkOffAt(account, setup.quest, taskIdentity(setup.bank), {
      at: daysAgo(setup, 1, 1),
      timeZone: setup.timeZone,
    });
    await logIn(page, account, "/badlands");
    await turnOverCard(page, SKELETON.name);
    await click(chooseFight(page));
    await click(page.getByRole(...named("link", FIGHTS_COPY.fightOnHome)));
    await expect(hitPoints(page, SKELETON)).toHaveAttribute("value", "6");

    await open(page, tasksPath(setup));
    await click(bankCheckbox(page, true));
    await expect(bankCheckbox(page, false)).toBeEnabled();
    await checkOffBank(page, setup);
    await expect(hitPoints(page, SKELETON)).toHaveAttribute("value", "4");
  });
});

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

  test("unchecking the last hit takes back the slaying", async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, NEAR_SLAYING, 1));
    await seedHits(setup, NEAR_SLAYING + 1, true);
    await logIn(page, account);
    await expect(
      page.getByText("26 experience", { exact: true }),
    ).toBeVisible();
    await click(stretchSquare(page, setup));
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "1");
    await expect(
      page.getByText("14 experience", { exact: true }),
    ).toBeVisible();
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

  test("fleeing can be undone", { tag: "@feedback-recovery" }, async ({
    account,
    page,
    testData: data,
  }) => {
    const setup = await life(account, data);
    await seedFight(account, GHOUL.id, daysAgo(setup, 2, 1));
    await seedHits(setup, 2);
    await logIn(page, account);
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "5");
    await click(page.getByRole(...named("button", FIGHTS_COPY.flee)));
    await click(page.getByRole(...named("button", PASSAGES_COPY.undo)));
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "5");
    const notice = page.getByRole("status").filter({
      hasText: FIGHTS_COPY.fleeUndone,
    });
    await expect(notice).toBeVisible();
    await click(page.getByRole(...named("link", FIGHTS_COPY.badlands)));
    await click(page.getByRole(...named("link", FIGHTS_COPY.fightOnHome)));
    await expect(hitPoints(page, GHOUL)).toHaveAttribute("value", "5");
    await expect(notice).toHaveCount(0);
  });
});
