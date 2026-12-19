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
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import { saveTimeZone } from "@/server/writes/accounts/users-store.ts";
import { readExperience } from "@/server/writes/experience/experience-store.ts";
import {
  changeGrimoireStatus,
  ensureLife,
} from "@/server/writes/grimoires/store.ts";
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
import { QUICK_ADD_COPY } from "@/shared/presentation/copy/quick-add.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { addMember } from "../support/grimoires/grimoire-members-test-kit.ts";
import { quickAdd } from "../support/parts/quick-add/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import {
  boxOf,
  click,
  fill,
  passageOf,
  passageToBottom,
  press,
  revisit,
  select,
  whenHydrated,
} from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { ownLife } from "./life-test-kit.ts";

// How many days from the quest's today each of the Background's dates is.
const COMMITTEE = -12;
const ABSTRACT = 3;
const VENUE = 4;
const BIRTHDAY = 12;
const GRANT = 46;
const DEFENSE = 92;
// Enough dates for the page to scroll on the test's screen.
const MANY_DATES = 30;
const MONTHS_IN_A_YEAR = 12;
const DESKTOP_WIDTH = 1280;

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

async function datesOf(
  { owner, questId }: Thesis,
  listId: PassageId,
): Promise<readonly { readonly text: string; readonly day: string | null }[]> {
  const items = await readSpellsNow(owner.id, questId, listId);
  return items.map(({ text, day }) => ({ text, day }));
}

function passagePath({ questId, deadlines }: Thesis): string {
  return `/grimoires/${questId}?section=${deadlines.id}`;
}

// The list's dates of today and later, in the order it shows them.
function comingOn(page: Page): Locator {
  return page.getByRole(...named("list", "Deadlines"));
}

function pastFold(page: Page, count: number): Locator {
  return page.getByRole(...named("group", DATES_COPY.pastCount(count)));
}

function dateRow(page: Page, text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

// A date's row in Home's Coming Up.
function homeDateRow(page: Page, text: string): Locator {
  return page
    .getByRole(...named("list", DATES_COPY.home.heading))
    .getByRole("listitem")
    .filter({ hasText: text });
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

// The same day a year on. day isn't 29 February.
function aYearOn(day: LocalDate): LocalDate {
  const [year = 0] = day.split("-").map(Number);
  return `${year + 1}${day.slice("YYYY".length)}`;
}

test.describe("use_case_prophecies_passages", () => {
  test("dates sort by day", async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    await addDates(setup, setup.deadlines.id, [
      ["Grant deadline", GRANT],
      ["Advisor check-in", 0],
    ]);

    await logIn(page, account, passagePath(setup));

    const rows = comingOn(page).getByRole("listitem");
    await expect(rows).toHaveCount(2);
    await expect(rows).toHaveText(
      ["Advisor check-in", "Grant deadline"].map(containing),
    );
    await expect(dateRow(page, "Advisor check-in")).toContainText(
      DATES_COPY.countdown({ kind: "today" }),
    );
    await expect(dateRow(page, "Grant deadline")).toContainText("in 7 weeks");
  });

  test("past dates fold under Past", async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    await addDates(setup, setup.deadlines.id, [
      ["Committee meeting", COMMITTEE],
      ["Advisor check-in", 0],
    ]);

    await logIn(page, account, passagePath(setup));

    const fold = pastFold(page, 1);
    await expect(
      fold.getByText(DATES_COPY.pastCount(1), { exact: true }),
    ).toContainText(DATES_COPY.pastCount(1));
    await expect(fold).not.toHaveAttribute("open");
    await expect(fold.getByText("Committee meeting")).toBeAttached();
    await expect(fold.getByText("Committee meeting")).toBeHidden();
    await expect(
      comingOn(page).getByText("Advisor check-in", { exact: true }),
    ).toBeVisible();
    await expect(fold.getByText("Advisor check-in")).toHaveCount(0);
  });

  test("a date becomes past when its day ends", async ({
    account,
    page,
    testData,
  }) => {
    // Twenty-six hours apart, so the east's today is always a day or two
    // after the west's: moving the owner east passes midnight.
    await saveTimeZone(account.id, "Etc/GMT+12");
    const setup = await thesis(account, testData);
    await addDates(setup, setup.deadlines.id, [["Advisor check-in", 0]]);
    await saveTimeZone(account.id, "Etc/GMT-14");

    await logIn(page, account, passagePath(setup));

    const fold = pastFold(page, 1);
    await expect(
      fold.getByText(DATES_COPY.pastCount(1), { exact: true }),
    ).toContainText(DATES_COPY.pastCount(1));
    await click(fold.getByText(DATES_COPY.pastCount(1), { exact: true }));
    await expect(fold.getByText("Advisor check-in")).toBeVisible();
    await expect(comingOn(page)).toHaveCount(0);
  });

  test("choosing Add opens the dialog with the search text", {
    tag: "@keyboard-focus",
  }, async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    await logIn(page, account, passagePath(setup));

    const dialog = await openAddDialog(page, "Abstract due");

    await expect(
      dialog.getByRole(...named("textbox", DATES_COPY.dialog.text)),
    ).toHaveValue("Abstract due");
    const today = dayButton(dialog, setup.today, setup.today);
    await expect(today).toHaveAttribute("aria-pressed", "true");
    await expect(today).toHaveAttribute("aria-current", "date");
    await expect(today).toBeFocused();
  });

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

  test("pressing Enter picks a date with the keyboard", {
    tag: "@keyboard-focus",
  }, async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    await logIn(page, account, passagePath(setup));
    const box = searchBox(page);
    await fill(box, "Abstract due");

    await press(box, "Enter");
    const dialog = addDialog(page);
    await expect(dayButton(dialog, setup.today, setup.today)).toBeFocused();
    await press(page, "ArrowRight");
    await press(page, "ArrowRight");
    await press(page, "ArrowRight");
    await press(page, "Enter");
    await click(dialog.getByRole(...named("button", DATES_COPY.dialog.add)));

    await expect(dialog).toBeHidden();
    await expect(comingOn(page).getByText("Abstract due")).toBeVisible();
    await expect
      .poll(() => datesOf(setup, setup.deadlines.id))
      .toStrictEqual([
        { text: "Abstract due", day: addDays(setup.today, ABSTRACT) },
      ]);
  });

  test("choosing Cancel adds nothing", { tag: "@feedback-recovery" }, async ({
    account,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    await logIn(page, account, passagePath(setup));

    const dialog = await openAddDialog(page, "Abstract due");
    await press(page, "Escape");

    await expect(dialog).toBeHidden();
    await expect(searchBox(page)).toHaveValue("Abstract due");
    // Prove the cancellation across the next successful save and a reload.
    const next = await openAddDialog(page, "Book a room");
    await click(next.getByRole(...named("button", DATES_COPY.dialog.add)));
    await expect(comingOn(page).getByText("Book a room")).toBeVisible();
    await revisit(page, "reload");
    await expect(comingOn(page).getByText("Book a room")).toBeVisible();
    await expect(comingOn(page).getByText("Abstract due")).toHaveCount(0);
    expect(await datesOf(setup, setup.deadlines.id)).toStrictEqual([
      { text: "Book a room", day: setup.today },
    ]);
  });

  test("a duplicate needs the same text and the same day", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    const { today } = setup;
    // A day that also appears a year later.
    const away = [BIRTHDAY, BIRTHDAY + 1].find(
      (days) => !addDays(today, days).endsWith("-02-29"),
    );
    requireTestCondition(away !== undefined, "No birthday outside leap day");
    const birthday = addDays(today, away);
    await addDates(setup, setup.deadlines.id, [["Mom's birthday", away]]);
    await logIn(page, account, passagePath(setup));

    const dialog = await openAddDialog(page, "Mom's birthday");
    await chooseDay(dialog, today, today, birthday);
    const add = dialog.getByRole(...named("button", DATES_COPY.dialog.add));
    await click(add);

    await expect(
      dialog.getByText(
        DATES_COPY.dialog.already(
          "Mom's birthday",
          dayWords(birthday, today).inStatus,
        ),
      ),
    ).toBeVisible();
    const nextYear = aYearOn(birthday);
    await chooseDay(dialog, today, birthday, nextYear);
    await click(add);

    await expect(dialog).toBeHidden();
    await expect
      .poll(() => datesOf(setup, setup.deadlines.id))
      .toStrictEqual([
        { text: "Mom's birthday", day: birthday },
        { text: "Mom's birthday", day: nextYear },
      ]);
  });

  test("the dialog doesn't move the page", {
    tag: "@visual-pointer",
  }, async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    await addDates(
      setup,
      setup.deadlines.id,
      Array.from(
        { length: MANY_DATES },
        (_, index) => [`Milestone ${index + 1}`, index] as const,
      ),
    );
    await logIn(page, account, passagePath(setup));
    const add = addButton(page);
    await whenHydrated(add);
    // A screen a little shorter than the page, so at its bottom the page
    // has scrolled and Add is still in view.
    const box = await boxOf(add);
    const { height } = await passageOf(page);
    await page.setViewportSize({
      width: DESKTOP_WIDTH,
      height: Math.round(height - box.y / 2),
    });
    await passageToBottom(page);
    const before = await passageOf(page);
    expect(before.top).toBeGreaterThan(0);
    await expect(add).toBeInViewport();

    await click(add);

    await expect(addDialog(page)).toBeVisible();
    expect(await passageOf(page)).toStrictEqual(before);
  });

  test("changing a date's day", async ({ account, page, testData }) => {
    const setup = await thesis(account, testData);
    const { today } = setup;
    const abstract = addDays(today, ABSTRACT);
    await addDates(setup, setup.deadlines.id, [["Abstract due", ABSTRACT]]);
    await logIn(page, account, passagePath(setup));

    const leaf = page.getByRole(
      ...named(
        "button",
        DATES_COPY.changeDay("Abstract due", dayWords(abstract, today)),
      ),
    );
    await click(leaf);
    const dialog = page.getByRole(
      ...named("dialog", DATES_COPY.dialog.changeTitle),
    );
    const venue = addDays(today, VENUE);
    await chooseDay(dialog, today, abstract, venue);
    await click(dialog.getByRole(...named("button", DATES_COPY.dialog.save)));

    await expect(dialog).toBeHidden();
    await expect
      .poll(() => datesOf(setup, setup.deadlines.id))
      .toStrictEqual([{ text: "Abstract due", day: venue }]);
  });

  test("choosing Dates in Quick Add asks for the day in a second step", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    const { today } = setup;
    await logIn(page, account, `/grimoires/${setup.questId}`);
    const dialog = await quickAdd.open(page);
    await select(quickAdd.quest(dialog), { label: "Thesis" });
    await quickAdd.add(dialog, "Grant deadline", "Deadlines");

    const step = dialog.getByRole(...named("group", DATES_COPY.quickAdd.step));
    await expect(step).toBeVisible();
    const grant = addDays(today, GRANT);
    await chooseDay(step, today, today, grant);
    await click(dialog.getByRole(...named("button", DATES_COPY.dialog.add)));

    await expect(dialog.getByRole("status")).toHaveText(
      QUICK_ADD_COPY.savedToPassage("Thesis", "Deadlines"),
    );
    await expect
      .poll(() => datesOf(setup, setup.deadlines.id))
      .toStrictEqual([{ text: "Grant deadline", day: grant }]);
  });

  test("changing a list to Dates dates every item today", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    const someday = saved(
      await savePassage(account.id, setup.questId, {
        name: "Someday",
        type: "plain",
      }),
    );
    await writePassageContents(account.id, setup.questId, someday.id, {
      kind: "add",
      text: "Visit Lisbon",
    });
    await logIn(
      page,
      account,
      `/grimoires/${setup.questId}?section=${someday.id}`,
    );

    const settings = page.getByRole(...named("button", PASSAGES_COPY.settings));
    await click(settings);
    const form = page.getByRole(...named("form", PASSAGES_COPY.settings));
    await select(
      form.getByRole(...named("combobox", PASSAGES_COPY.fields.kind)),
      {
        label: PASSAGES_COPY.kinds.date,
      },
    );
    await click(form.getByRole(...named("button", PASSAGES_COPY.save)));

    await expect(
      page.getByRole(...named("dialog", PASSAGES_COPY.settings)),
    ).toBeHidden();
    await expect(page.getByText(PASSAGES_COPY.saved)).toBeAttached();
    await expect(settings).toBeFocused();
    expect(await datesOf(setup, someday.id)).toStrictEqual([
      { text: "Visit Lisbon", day: setup.today },
    ]);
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

  test("dates of deleted quests stay off Home", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    await addDates(setup, setup.deadlines.id, [["Advisor check-in", 0]]);
    await changeGrimoireStatus(account.id, setup.questId, "deleted");

    await logIn(page, account);

    await expect(page.getByText(DATES_COPY.home.empty)).toBeVisible();
    await expect(page.getByText("Advisor check-in")).toHaveCount(0);
  });

  test("a member sees a shared quest's dates", async ({
    account,
    otherAccount,
    page,
    testData,
  }) => {
    const setup = await thesis(account, testData);
    await addMember(account, setup.questId, otherAccount);
    await addDates(setup, setup.deadlines.id, [["Advisor check-in", 0]]);

    await logIn(page, otherAccount);

    const row = homeDateRow(page, "Advisor check-in");
    await expect(row).toBeVisible();
    await expect(row.getByRole(...named("link", "Thesis"))).toHaveAttribute(
      "href",
      `/grimoires/${setup.questId}`,
    );
  });
});
