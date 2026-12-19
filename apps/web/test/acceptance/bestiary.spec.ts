// Issues #1388 and #1447, one acceptance test per scenario, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import { circleStart } from "@/shared/domain/experience/experience.ts";
import { MONSTERS, type Monster } from "@/shared/domain/fights/monsters.ts";
import { HOME_PATH } from "@/shared/domain/routes.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/domain/streaks/streaks.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { fixtureMonster, GHOUL, SKELETON } from "../support/fights-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open } from "../support/stable/playwright.ts";
import { testDatabaseTime } from "../support/test-database/clock-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import {
  daysAgo,
  type Life,
  life,
  seedHits,
  stretchSquare,
} from "./badlands-fight-test-kit.ts";

const PROFILE = "/profile";
const EARLIER_SLAYING_DAYS_AGO = 8;
const CIRCLE = 5;
const PARTIAL_SLAYINGS = 3;
const CHECK_OFFS_TO_SLAY_GHOUL = 5;
const REVENANT = fixtureMonster("revenant");
const FULL_SLAYINGS = 12;
const SLAYINGS_BEFORE_LAST_HIT = 9;

function bestiary(page: Page): Locator {
  return page.getByRole(...named("region", PROFILE_COPY.bestiary));
}

function row(page: Page, monster: string): Locator {
  return bestiary(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

async function seedSlayings(
  setup: Life,
  monster: Monster,
  count: number,
): Promise<void> {
  await Promise.all(
    Array.from({ length: count }, (_, index) => {
      const day = EARLIER_SLAYING_DAYS_AGO + index;
      return seedFight(setup.account, monster.id, daysAgo(setup, day), {
        slainAt: daysAgo(setup, day, 1),
      });
    }),
  );
}

async function seedCircleFive(
  { account, quest }: Life,
  slayingExperience = 0,
): Promise<void> {
  await getDb().transaction((tx) =>
    recordEvents(
      tx,
      { user: account.id, questId: quest.id },
      "adding",
      Array.from({ length: circleStart(CIRCLE) - slayingExperience }, () =>
        crypto.randomUUID(),
      ),
    ),
  );
}

async function expectMastery(
  monsterRow: Locator,
  name: string,
  label: string,
  value: number,
): Promise<void> {
  const meter = monsterRow.getByRole(...named("meter", `${name} mastery`));
  await expect(meter).toBeVisible();
  await expect(meter).toHaveAttribute("min", "0");
  await expect(meter).toHaveAttribute("max", "10");
  await expect(meter).toHaveAttribute("value", String(value));
  await expect(monsterRow.getByText(label, { exact: true })).toBeVisible();
  await expect(
    monsterRow.getByText(`${value} of 10`, { exact: true }),
  ).toBeVisible();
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

  test("a taken-back slaying leaves the count", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await life(account, testData);
    await seedFight(
      account,
      GHOUL.id,
      daysAgo(setup, CHECK_OFFS_TO_SLAY_GHOUL - 1, 1),
    );
    await seedHits(setup, CHECK_OFFS_TO_SLAY_GHOUL, true);
    await logIn(page, account, PROFILE);
    await expect(
      row(page, GHOUL.name).getByText("Slain once", { exact: true }),
    ).toBeVisible();
    await open(page, HOME_PATH);
    await click(stretchSquare(page, setup));
    await expect(
      page.getByRole(...named("meter", FIGHTS_COPY.meter(GHOUL))),
    ).toBeVisible();
    await open(page, PROFILE);
    await expect(
      row(page, GHOUL.name).getByText("Not yet slain", { exact: true }),
    ).toBeVisible();
    await expect(
      bestiary(page).getByText("0 monsters slain", { exact: true }),
    ).toBeVisible();
  });

  test("no slayings yet", async ({ account, page }) => {
    await logIn(page, account, PROFILE);
    const card = bestiary(page);
    await expect(
      card.getByText("0 monsters slain", { exact: true }),
    ).toBeVisible();
    await expect(
      card.getByText("To start a fight, go to Badlands and choose Fight."),
    ).toBeVisible();
    await expect(
      card.getByRole(...named("link", FIGHTS_COPY.badlands)),
    ).toHaveAttribute("href", "/badlands");
    await expect(
      row(page, "Ghoul").getByText("Circle 6", { exact: true }),
    ).toBeVisible();
  });

  test("the Bestiary shows progress toward mastery", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await life(account, testData);
    await seedSlayings(setup, SKELETON, PARTIAL_SLAYINGS);
    await seedCircleFive(setup, PARTIAL_SLAYINGS * SKELETON.hitPoints);
    await logIn(page, account, PROFILE);
    const skeleton = row(page, SKELETON.name);
    await expect(
      skeleton.getByText("Slain 3 times", { exact: true }),
    ).toBeVisible();
    await expectMastery(skeleton, SKELETON.name, "Mastery", PARTIAL_SLAYINGS);
  });

  test("ten slayings master a monster", async ({ account, page, testData }) => {
    const setup = await life(account, testData);
    await seedSlayings(setup, GHOUL, FULL_SLAYINGS);
    await logIn(page, account, PROFILE);
    const ghoul = row(page, GHOUL.name);
    await expect(
      ghoul.getByText("Slain 12 times", { exact: true }),
    ).toBeVisible();
    await expectMastery(ghoul, GHOUL.name, "★ Mastered", 10);
  });

  test("an unslain unlocked monster shows an empty meter", async ({
    account,
    page,
    testData,
  }) => {
    await seedCircleFive(await life(account, testData));
    await logIn(page, account, PROFILE);
    const skeleton = "Skeleton";
    const skeletonRow = row(page, skeleton);
    await expect(
      skeletonRow.getByText("Not yet slain", { exact: true }),
    ).toBeVisible();
    await expectMastery(skeletonRow, skeleton, "Mastery", 0);
  });

  test("a locked monster shows no meter", async ({
    account,
    page,
    testData,
  }) => {
    await seedCircleFive(await life(account, testData));
    await logIn(page, account, PROFILE);
    const ghoul = row(page, "Ghoul");
    await expect(ghoul.getByText("Circle 6", { exact: true })).toBeVisible();
    await expect(ghoul.getByRole("meter")).toHaveCount(0);
  });

  test("taking back a slaying lowers mastery", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await life(account, testData);
    await seedSlayings(setup, GHOUL, SLAYINGS_BEFORE_LAST_HIT);
    await seedFight(
      account,
      GHOUL.id,
      daysAgo(setup, CHECK_OFFS_TO_SLAY_GHOUL - 1, 1),
    );
    await seedHits(setup, CHECK_OFFS_TO_SLAY_GHOUL, true);
    await logIn(page, account, PROFILE);
    const ghoul = row(page, GHOUL.name);
    await expectMastery(ghoul, GHOUL.name, "★ Mastered", 10);
    await open(page, HOME_PATH);
    await click(stretchSquare(page, setup));
    await expect(
      page.getByRole(...named("meter", FIGHTS_COPY.meter(GHOUL))),
    ).toBeVisible();
    await open(page, PROFILE);
    await expectMastery(ghoul, GHOUL.name, "Mastery", SLAYINGS_BEFORE_LAST_HIT);
  });
});
