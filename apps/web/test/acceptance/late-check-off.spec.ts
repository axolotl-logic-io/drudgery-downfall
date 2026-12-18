// Issue #1296's scenarios, one test each, through the built site: a
// check-off from Home's recurring task grids for an earlier period counts as made in
// it. It undoes that period's damage for everyone it hit, can hit the monster
// at the end of the period, and heals when made. Unchecking takes those back.
//
// The Background: the quest "Morning" has a daily task, Stretch, added
// yesterday and missed. An older daily task, Floss, missed on each of the
// ten days since the user's health began, wore them down to 70 before
// Stretch's damage, so they stand at 67.
//
// The site's clock is real. The owner's time zone is the one where it is
// about noon now, so no midnight passes during a test, and each day is
// counted from the quest's today in that zone.

import { expect, type Locator, type Page } from "@playwright/test";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { grimoireMembers } from "@/server/infrastructure/db/tables/grimoire-members.ts";
import { spells } from "@/server/infrastructure/db/tables/passages.ts";
import { saveTimeZone } from "@/server/writes/accounts/users-store.ts";
import { readExperience } from "@/server/writes/experience/experience-store.ts";
import { markTaskPeriod } from "@/server/writes/streaks/streak-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import { EVENT_KIND_WEIGHTS } from "@/shared/domain/experience/experience.ts";
import { HEALING } from "@/shared/domain/health/health.ts";
import { HOME_PATH } from "@/shared/domain/routes.ts";
import {
  addDays,
  type LocalDate,
  localDate,
  startOfDate,
} from "@/shared/domain/streaks/streaks.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { HEALTH_COPY } from "@/shared/presentation/copy/health.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { periodName } from "@/shared/presentation/dates/calendar-days.ts";
import { GHOUL } from "../support/fights-test-kit.ts";
import { addMember } from "../support/grimoires/grimoire-members-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click } from "../support/stable/playwright.ts";
import {
  noonZone,
  testDatabaseTime,
} from "../support/test-database/clock-test-kit.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";

// The Background's health before yesterday's damage.
const WORN = 60;
// The days since the user's health began, each of which Floss missed.
const DAYS_OF_HEALTH = 10;
// How long ago Floss was added, before the user's health began.
const FLOSS_AGE = 20;
const HOUR_MS = 3_600_000;

interface Morning {
  readonly quest: Grimoire;
  readonly stretchNumber: number;
  readonly today: LocalDate;
  readonly healthSince: Date;
}

// The Background, for the owner: their quest "Morning" with the daily
// tasks Floss, added long ago, and Stretch, added yesterday, and their
// health begun ten days ago.
async function morning(owner: User, testData: TestData): Promise<Morning> {
  const now = await testDatabaseTime();
  const timeZone = noonZone(now);
  if (!(await saveTimeZone(owner.id, timeZone))) {
    throw new Error(`The time zone ${timeZone} was not saved`);
  }
  const quest = await testData.quest("Morning");
  const floss = await testData.task(quest, "Floss", "daily");
  const stretch = await testData.task(quest, "Stretch", "daily");
  if (stretch.taskNumber === null) {
    throw new Error("The starting lists were not saved");
  }
  const today = localDate(now, timeZone);
  const healthSince = startOfDate(addDays(today, -DAYS_OF_HEALTH), timeZone);
  const db = getDb();
  await db
    .update(spells)
    .set({ createdAt: startOfDate(addDays(today, -FLOSS_AGE), timeZone) })
    .where(eq(spells.id, floss.id));
  await db
    .update(spells)
    .set({
      createdAt: new Date(
        startOfDate(addDays(today, -1), timeZone).getTime() + HOUR_MS,
      ),
    })
    .where(eq(spells.id, stretch.id));
  await db
    .update(spells)
    .set({ recurringSince: healthSince })
    .where(eq(spells.questId, quest.id));
  await seedFight(owner, GHOUL.id, healthSince);
  return {
    quest,
    stretchNumber: stretch.taskNumber,
    today,
    healthSince,
  };
}

function healthBar(page: Page): Locator {
  return page.getByRole(...named("meter", HEALTH_COPY.health));
}

function experienceShown(page: Page, experience: number): Locator {
  return page.getByText(`${String(experience)} ${HEALTH_COPY.experienceUnit}`, {
    exact: true,
  });
}

function stretchSquare(page: Page, { today }: Morning): Locator {
  return page.getByRole(
    ...named(
      "button",
      HOME_COPY.square("Stretch", periodName("daily", addDays(today, -1))),
    ),
  );
}

test.describe("use_case_health", () => {
  test("a late check-off restores health and earns experience", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await morning(account, testData);
    const { experience } = await readExperience(account.id);
    await logIn(page, account);
    await expect(healthBar(page)).toHaveAttribute(
      "value",
      String(WORN - GHOUL.missedRecurring),
    );
    await expect(experienceShown(page, experience)).toBeVisible();

    await click(stretchSquare(page, setup));
    await expect(healthBar(page)).toHaveAttribute(
      "value",
      String(WORN + HEALING),
    );
    await expect(
      experienceShown(page, experience + EVENT_KIND_WEIGHTS["checking-off"]),
    ).toBeVisible();
    const dailies = page.getByRole(
      ...named("region", CADENCE_COPY.words("daily").heading),
    );
    await expect(dailies.getByRole("status")).toHaveCount(0);
  });

  test("unchecking the late check-off brings the damage back", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await morning(account, testData);
    const marked = await markTaskPeriod(
      account.id,
      setup.quest.id,
      {
        date: addDays(setup.today, -1),
        number: setup.stretchNumber,
        done: true,
      },
      // By the database's clock, as Home's action marks it: the site reads
      // by that clock and leaves out events recorded after its now, so a
      // runner's clock ahead of it would hide the check-off's healing.
      await testDatabaseTime(),
    );
    expect(marked).toBe(true);
    const { experience } = await readExperience(account.id);
    await logIn(page, account);
    await expect(healthBar(page)).toHaveAttribute(
      "value",
      String(WORN + HEALING),
    );
    await expect(experienceShown(page, experience)).toBeVisible();

    await click(stretchSquare(page, setup));

    await expect(healthBar(page)).toHaveAttribute(
      "value",
      String(WORN - GHOUL.missedRecurring),
    );
    await expect(
      experienceShown(page, experience - EVENT_KIND_WEIGHTS["checking-off"]),
    ).toBeVisible();
  });

  test("a member's late check-off undoes the damage and heals everyone", async ({
    account,
    otherAccount,
    page,
    testData,
  }) => {
    const setup = await morning(account, testData);
    await addMember(account, setup.quest.id, otherAccount);
    // The member's health began with the owner's, and they had joined by
    // then, so the quest's missed tasks damaged them as much.
    const db = getDb();
    await seedFight(otherAccount, GHOUL.id, setup.healthSince);
    await db
      .update(grimoireMembers)
      .set({ joinedAt: setup.healthSince })
      .where(
        and(
          eq(grimoireMembers.questId, setup.quest.id),
          eq(grimoireMembers.userId, otherAccount.id),
        ),
      );
    await logIn(page, otherAccount);
    const before = WORN - GHOUL.missedRecurring;
    await expect(healthBar(page)).toHaveAttribute("value", String(before));

    await click(stretchSquare(page, setup));

    await expect(healthBar(page)).toHaveAttribute(
      "value",
      String(WORN + HEALING),
    );
    await logIn(page, account, HOME_PATH);
    await expect(healthBar(page)).toHaveAttribute(
      "value",
      String(WORN + HEALING),
    );
  });
});
