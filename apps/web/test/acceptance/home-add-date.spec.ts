// "use_case_home_add_prophecy" in use-cases/home.md through the built site:
// Coming Up's Add dialog adds a date to a chosen Dates list, asking for its
// day, and Undo takes it back.
import { expect, type Locator, type Page } from "@playwright/test";
import { readGrimoireToday } from "@/server/reads/passages/date-store.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { addDays, type LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open, press } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { ownLife } from "./life-test-kit.ts";

const BIRTHDAY = "Mum's birthday";

interface Destination {
  readonly questId: GrimoireId;
  readonly id: PassageId;
}

interface Background {
  readonly lifeLabel: string;
  readonly deadlinesLabel: string;
  readonly life: Destination;
  readonly deadlines: Destination;
  readonly today: LocalDate;
}

const test = base.extend<{ background: Background }>({
  background: async (
    {
      account,
      testData,
    }: { readonly account: User; readonly testData: TestData },
    use: (background: Background) => Promise<void>,
  ): Promise<void> => {
    await ensureLife(account.id);
    const life = await ownLife(account.id);
    const dates = (await readPassages(account.id, life.id)).find(
      ({ type }) => type === "date",
    );
    const today = await readGrimoireToday(account.id, life.id);
    requireTestCondition(
      dates !== undefined && today !== undefined,
      "Life has no Dates list",
    );
    const thesis = await testData.quest("Thesis");
    const deadlines = await savePassage(account.id, thesis.id, {
      name: "Deadlines",
      type: "date",
    });
    requireTestCondition(
      typeof deadlines === "object" && "id" in deadlines,
      "Thesis has no Deadlines list",
    );
    await use({
      lifeLabel: HOME_COPY.passageName(life.name, dates.name),
      deadlinesLabel: HOME_COPY.passageName(thesis.name, deadlines.name),
      life: { questId: life.id, id: dates.id },
      deadlines: { questId: thesis.id, id: deadlines.id },
      today,
    });
  },
});

function comingUp(page: Page): Locator {
  return page.getByRole(...named("region", DATES_COPY.home.heading));
}

function entry(page: Page): Locator {
  return page.getByRole(...named("dialog", DATES_COPY.home.addDate));
}

function field(page: Page): Locator {
  return entry(page).getByRole(...named("textbox", DATES_COPY.home.field));
}

function menu(page: Page): Locator {
  return entry(page).getByRole(...named("combobox", HOME_COPY.passageField));
}

function dialog(page: Page, list: string): Locator {
  return page.getByRole(...named("dialog", DATES_COPY.dialog.addTitle(list)));
}

function dateRow(page: Page, text: string): Locator {
  return page
    .getByRole(...named("list", DATES_COPY.home.heading))
    .getByRole("listitem")
    .filter({ hasText: text });
}

// Opens the dialog and types text into its field.
async function startAdding(page: Page, text: string): Promise<void> {
  await click(
    comingUp(page).getByRole(...named("button", DATES_COPY.home.addDate)),
  );
  await expect(field(page)).toBeFocused();
  await fill(field(page), text);
}

test.describe("use_case_home_add_prophecy", () => {
  test("adds a date to Life's Dates list on the day chosen", {
    tag: "@keyboard-focus",
  }, async ({ account, background, page }) => {
    await logIn(page, account);
    await startAdding(page, BIRTHDAY);

    await expect(menu(page)).toHaveValue(background.lifeLabel);
    await click(menu(page));
    await expect(page.getByRole("option")).toHaveText([
      "Life › Prophecies",
      "Thesis › Deadlines",
    ]);
    await press(menu(page), "Escape");
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");

    await press(field(page), "Enter");
    const adding = dialog(page, "Life › Prophecies");
    const today = dayWords(background.today, background.today);
    await expect(
      adding.getByRole(...named("button", today.name)),
    ).toBeFocused();
    await press(page, "ArrowRight");
    await press(page, "Enter");
    await click(adding.getByRole(...named("button", DATES_COPY.dialog.add)));

    const tomorrow = addDays(background.today, 1);
    const row = dateRow(page, BIRTHDAY);
    await expect(row).toContainText(
      DATES_COPY.countdown({ kind: "days", days: 1 }),
    );
    await expect(row.getByRole(...named("link", "Life"))).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: BIRTHDAY }),
    ).toHaveText(
      DATES_COPY.home.added(
        BIRTHDAY,
        "Life › Prophecies",
        dayWords(tomorrow, background.today).inStatus,
      ),
    );
    await expect(entry(page)).toBeHidden();
    await expect(
      comingUp(page).getByRole(...named("button", DATES_COPY.home.addDate)),
    ).toBeFocused();

    await open(page, grimoirePath(background.life.questId, background.life.id));
    await expect(page.getByText(BIRTHDAY, { exact: true })).toBeVisible();
  });
});
