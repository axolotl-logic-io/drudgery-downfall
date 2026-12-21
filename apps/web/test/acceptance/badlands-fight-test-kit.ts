import type { Locator, Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { saveTimeZone } from "@/server/writes/accounts/users-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import {
  addDays,
  type Cadence,
  type LocalDate,
  localDate,
  startOfDate,
} from "@/shared/domain/streaks/streaks.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { periodName } from "@/shared/presentation/dates/calendar-days.ts";
import { GLUTTON } from "../support/fights-test-kit.ts";
import { named } from "../support/stable/named.ts";
import {
  checkOffAt,
  taskIdentity,
} from "../support/test-database/check-off-test-kit.ts";
import {
  NOON,
  testDatabaseTime,
  zoneAt,
} from "../support/test-database/clock-test-kit.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";

const HOUR = 3_600_000;
const WEEK = 7;
const PAST_HIT_HOUR = 8;
const RECURRING_CADENCE: Cadence = "daily";
const STRETCH = "Stretch";
const BANK = "Call the bank";

interface Life {
  readonly account: User;
  readonly quest: Grimoire;
  readonly stretch: Task;
  readonly bank: Task;
  readonly tasksId: PassageId;
  readonly today: LocalDate;
  readonly timeZone: string;
}

function daysAgo({ today, timeZone }: Life, days: number, hour = 0): Date {
  return new Date(
    startOfDate(addDays(today, -days), timeZone).getTime() + hour * HOUR,
  );
}

// The account's quest Life with the daily task Stretch, added a week ago,
// and the one-off task Call the bank, in the account's time zone, where
// the hour is about hour now.
async function life(account: User, data: TestData, hour = NOON): Promise<Life> {
  const now = await testDatabaseTime();
  const timeZone = zoneAt(now, hour);
  await saveTimeZone(account.id, timeZone);
  const quest = await data.quest("Life");
  const stretch = await data.task(quest, STRETCH, "daily");
  const bank = await data.task(quest, BANK);
  const tasksPassage = (await readPassages(account.id, quest.id)).at(0);
  if (tasksPassage === undefined) {
    throw new Error("Life has no Tasks list");
  }
  const setup = {
    account,
    quest,
    stretch,
    bank,
    tasksId: tasksPassage.id,
    today: localDate(now, timeZone),
    timeZone,
  };
  const added = daysAgo(setup, WEEK);
  await getDb()
    .update(tasks)
    .set({ createdAt: added, recurringSince: added })
    .where(eq(tasks.id, stretch.id));
  return setup;
}

async function seedHits(
  setup: Life,
  hits: number,
  includesToday = false,
): Promise<void> {
  const { account, quest, stretch, timeZone } = setup;
  let firstDay = hits;
  if (includesToday) {
    firstDay -= 1;
  }
  const moments = Array.from({ length: hits }, (_, index) => ({
    at: daysAgo(setup, firstDay - index, PAST_HIT_HOUR),
    timeZone,
    cadence: RECURRING_CADENCE,
  }));
  await checkOffAt(account, quest, taskIdentity(stretch), ...moments);
}

async function seedWounds(setup: Life, missed: number): Promise<void> {
  const startedAt = daysAgo(setup, missed + 2);
  await getDb()
    .update(tasks)
    .set({ createdAt: startedAt, recurringSince: startedAt })
    .where(eq(tasks.id, setup.stretch.id));
  await seedFight(setup.account, GLUTTON.id, startedAt, {
    fledAt: daysAgo(setup, 2),
  });
}

function stretchSquare(page: Page, setup: Life, days = 0): Locator {
  const period = periodName("daily", addDays(setup.today, -days));
  return page.getByRole(...named("button", HOME_COPY.square(STRETCH, period)));
}

export type { Life };
export { BANK, daysAgo, life, STRETCH, seedHits, seedWounds, stretchSquare };
