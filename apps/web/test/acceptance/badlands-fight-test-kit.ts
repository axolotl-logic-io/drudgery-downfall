import type { Locator, Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { saveTimeZone, type User } from "@/accounts/users-store.ts";
import { periodName } from "@/components/calendar-days.ts";
import { getDb } from "@/db/client.ts";
import { spells } from "@/db/tables/passages.ts";
import type { Grimoire } from "@/grimoires/store.ts";
import type { PassageId } from "@/passages/passage.ts";
import { readPassages } from "@/passages/passage-store.ts";
import type { Spell } from "@/passages/spell-store.ts";
import {
  addDays,
  type Cadence,
  type LocalDate,
  localDate,
  startOfDate,
} from "@/streaks/streaks.ts";
import { HOME_COPY } from "@/ui/copy/home.ts";
import { GHOUL } from "../support/fights-test-kit.ts";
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
  readonly stretch: Spell;
  readonly bank: Spell;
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
  const tasks = (await readPassages(account.id, quest.id)).at(0);
  if (tasks === undefined) {
    throw new Error("Life has no Tasks list");
  }
  const setup = {
    account,
    quest,
    stretch,
    bank,
    tasksId: tasks.id,
    today: localDate(now, timeZone),
    timeZone,
  };
  const added = daysAgo(setup, WEEK);
  await getDb()
    .update(spells)
    .set({ createdAt: added, recurringSince: added })
    .where(eq(spells.id, stretch.id));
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
    .update(spells)
    .set({ createdAt: startedAt, recurringSince: startedAt })
    .where(eq(spells.id, setup.stretch.id));
  await seedFight(setup.account, GHOUL.id, startedAt, {
    fledAt: daysAgo(setup, 2),
  });
}

function stretchSquare(page: Page, setup: Life, days = 0): Locator {
  const period = periodName("daily", addDays(setup.today, -days));
  return page.getByRole(...named("button", HOME_COPY.square(STRETCH, period)));
}

export type { Life };
export { BANK, daysAgo, life, STRETCH, seedHits, seedWounds, stretchSquare };
