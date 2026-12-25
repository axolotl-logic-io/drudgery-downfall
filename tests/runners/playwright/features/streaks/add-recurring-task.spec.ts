import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  fill,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const HOUSE = "House";
const CALL = "Call Mum";
const CLEAN = "Clean the bathroom";

function card(page: Page): Locator {
  return page.getByRole(...named("region", HOME_COPY.widgets.recurring.name));
}

async function addDialog(page: Page): Promise<Locator> {
  await click(card(page).getByRole(...named("button", HOME_COPY.addTask)));
  return page.getByRole(...named("dialog", HOME_COPY.addTask));
}

// Picks how often the dialog's task repeats, which starts as daily.
async function repeatWeekly(page: Page, dialog: Locator): Promise<void> {
  await click(
    dialog.getByRole(
      ...named("button", CADENCE_COPY.menu(CADENCE_COPY.choice("daily"))),
    ),
  );
  await click(
    page.getByRole(...named("menuitemradio", CADENCE_COPY.repeat("weekly"))),
  );
}

function field(row: Locator): Locator {
  return row.getByRole(...named("textbox", HOME_COPY.taskField));
}

test.describe("adding a recurring task on Home", () => {
  test("adds a weekly task to the default passage", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire(HOUSE);
    await testData.task(grimoire, CALL, "weekly");
    const { tasks } = await startingPassages(account.id, grimoire.id);
    await logIn(page, account);
    const row = await addDialog(page);
    await expect(field(row)).toBeFocused();
    await repeatWeekly(page, row);
    await fill(field(row), CLEAN);
    await click(row.getByRole(...named("button", HOME_COPY.add)));

    const weekly = card(page).getByRole(
      ...named("table", CADENCE_COPY.words("weekly").heading),
    );
    const added = weekly.getByRole("row").filter({ hasText: CLEAN });
    await expect(added.getByRole(...named("link", HOUSE))).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: HOME_COPY.taskAdded(CLEAN, HOUSE, "Tasks") }),
    ).toHaveText("Added “Clean the bathroom” to House › Tasks.");
    await expect(row).toBeHidden();
    await expect(
      card(page).getByRole(...named("button", HOME_COPY.addTask)),
    ).toBeFocused();

    await open(page, grimoirePath(grimoire.id, tasks.id));
    const task = page.getByRole("listitem").filter({ hasText: CLEAN });
    await expect(
      task.getByRole(...named("img", CADENCE_COPY.repeats("weekly"))),
    ).toBeVisible();
  });
});
