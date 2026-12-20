// Issue #1311's scenarios, one test each, through the built site: a Dates
// list keeps each date's day, shows its dates in day order with its past
// ones under a Past fold, and takes new dates through the Add a date
// dialog and Quick Add. Home's Coming Up shows the dates of
// today and later. In each, the quest "Thesis" has a Dates list
// "Deadlines". The Background's today is 30 November 2026; the site's
// clock is real, so each day is counted from the quest's today as the
// database reads it, and the scenario's dates keep their distance from it.

import { expect, type Locator, type Page } from "@playwright/test";
import { readGrimoireToday } from "@/server/reads/passages/date-store.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { readExperience } from "@/server/writes/experience/experience-store.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { addDays, type LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import { click, fill } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { ownLife } from "./life-test-kit.ts";

// How many days from the quest's today each of the Background's dates is.
const COMMITTEE = -12;
const ABSTRACT = 3;
const BIRTHDAY = 12;
const DEFENSE = 92;
const MONTHS_IN_A_YEAR = 12;

interface Thesis {
  readonly owner: User;
  readonly questId: GrimoireId;
  readonly deadlines: Passage;
  readonly today: LocalDate;
}

function saved(list: Awaited<ReturnType<typeof savePassage>>): Passage {
  if (typeof list !== "object" || !("id" in list)) {
    throw new Error("The list was not saved");
  }
  return list;
}

// The owner's quest "Thesis" with the Dates list "Deadlines", and its today.
async function thesis(owner: User, testData: TestData): Promise<Thesis> {
  const quest = await testData.quest("Thesis");
  const deadlines = saved(
    await savePassage(owner.id, quest.id, { name: "Deadlines", type: "date" }),
  );
  const today = await readGrimoireToday(owner.id, quest.id);
  if (today === undefined) {
    throw new Error("The quest has no today");
  }
  return { owner, questId: quest.id, deadlines, today };
}

// Adds the dates to the list in turn, each that many days from today.
async function addDates(
  { owner, questId, today }: Thesis,
  listId: PassageId,
  dates: readonly (readonly [string, number])[],
): Promise<void> {
  await dates.reduce(async (previous, [text, away]) => {
    await previous;
    await writePassageContents(owner.id, questId, listId, {
      kind: "add",
      text,
      day: addDays(today, away),
    });
  }, Promise.resolve());
}

function passagePath({ questId, deadlines }: Thesis): string {
  return `/grimoires/${questId}?section=${deadlines.id}`;
}

// The list's dates of today and later, in the order it shows them.
function comingOn(page: Page): Locator {
  return page.getByRole(...named("list", "Deadlines"));
}

function searchBox(page: Page): Locator {
  return page.getByRole(
    ...named("searchbox", PASSAGE_PAGE_COPY.searchIn("date", "Deadlines")),
  );
}

function addButton(page: Page): Locator {
  return page.getByRole(...named("button", PASSAGE_PAGE_COPY.add));
}

function addDialog(page: Page): Locator {
  return page.getByRole(
    ...named("dialog", DATES_COPY.dialog.addTitle("Deadlines")),
  );
}

// The day's button in the calendar within scope.
function dayButton(scope: Locator, today: LocalDate, day: LocalDate): Locator {
  return scope.getByRole(...named("button", dayWords(day, today).name));
}

// How many months on from from's month day's month is.
function monthsFrom(from: LocalDate, day: LocalDate): number {
  const [fromYear = 0, fromMonth = 0] = from.split("-").map(Number);
  const [year = 0, month = 0] = day.split("-").map(Number);
  return (year - fromYear) * MONTHS_IN_A_YEAR + month - fromMonth;
}

// Turns the calendar within scope, which shows from's month, to day's
// month, and chooses day.
async function chooseDay(
  scope: Locator,
  today: LocalDate,
  from: LocalDate,
  day: LocalDate,
): Promise<void> {
  const next = scope.getByRole(...named("button", DATES_COPY.dialog.nextMonth));
  const turns = monthsFrom(from, day);
  await Array.from({ length: turns }).reduce<Promise<void>>(
    async (previous) => {
      await previous;
      await click(next);
    },
    Promise.resolve(),
  );
  await click(dayButton(scope, today, day));
}

// Types text into the list's search box once the page has hydrated, and
// opens the Add a date dialog on it with Add.
async function openAddDialog(page: Page, text: string): Promise<Locator> {
  const box = searchBox(page);
  await fill(box, text);
  await click(addButton(page));
  const dialog = addDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe("use_case_prophecies_passages", () => {
  test("adding a date puts it in its place", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    const { today } = setup;
    await addDates(setup, setup.deadlines.id, [
      ["Advisor check-in", 0],
      ["Mom's birthday", BIRTHDAY],
    ]);
    await logIn(page, account, passagePath(setup));
    const before = (await readExperience(account.id)).counts.adding;

    const dialog = await openAddDialog(page, "Abstract due");
    const abstract = addDays(today, ABSTRACT);
    await chooseDay(dialog, today, today, abstract);
    await click(dialog.getByRole(...named("button", DATES_COPY.dialog.add)));

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText(
        DATES_COPY.added("Abstract due", dayWords(abstract, today).inStatus),
      ),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("button", PASSAGES_COPY.undo)),
    ).toBeVisible();
    await expect(comingOn(page).getByRole("listitem")).toHaveText(
      ["Advisor check-in", "Abstract due", "Mom's birthday"].map(containing),
    );
    await expect
      .poll(async () => (await readExperience(account.id)).counts.adding)
      .toBe(before + 1);
  });
});

test.describe("use_case_home_prophecies", () => {
  // Home's Coming up, and the dates it shows.
  function comingUp(page: Page): Locator {
    return page.getByRole(...named("list", DATES_COPY.home.heading));
  }

  test("every current and future date appears on Home", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    await addDates(setup, setup.deadlines.id, [
      ["Committee meeting", COMMITTEE],
      ["Advisor check-in", 0],
      ["Thesis defense", DEFENSE],
    ]);
    await ensureLife(account.id);
    const life = await ownLife(account.id);
    const lifeDates = (await readPassages(account.id, life.id)).find(
      ({ type }) => type === "date",
    );
    requireTestCondition(lifeDates !== undefined, "Life has no Dates list");
    await addDates({ ...setup, questId: life.id }, lifeDates.id, [
      ["Mom's birthday", BIRTHDAY],
    ]);

    await logIn(page, account);

    const coming = ["Advisor check-in", "Mom's birthday", "Thesis defense"];
    const rows = comingUp(page).getByRole("listitem");
    await expect(rows).toHaveCount(coming.length);
    await expect(rows).toHaveText(coming.map(containing));
    await expect(
      rows
        .and(
          page.getByRole(
            ...named(
              "listitem",
              DATES_COPY.home.row(
                "Advisor check-in",
                dayWords(setup.today, setup.today).name,
                "Thesis",
              ),
            ),
          ),
        )
        .getByRole(...named("link", "Thesis")),
    ).toBeVisible();
    await expect(
      rows
        .and(
          page.getByRole(
            ...named(
              "listitem",
              DATES_COPY.home.row(
                "Mom's birthday",
                dayWords(addDays(setup.today, BIRTHDAY), setup.today).name,
                "Life",
              ),
            ),
          ),
        )
        .getByRole(...named("link", "Life")),
    ).toBeVisible();
    await expect(comingUp(page).getByText("Committee meeting")).toHaveCount(0);
  });
});
